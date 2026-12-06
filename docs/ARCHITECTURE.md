# Architecture Overview

**Tripare Dog Breeds** is an offline-first React Native (Expo + TypeScript) mobile application designed to ingest, persist, filter, and render all **283 dog breeds** and **9 breed groups** from [Dog API v2](https://dogapi.dog/docs/api-v2) under unreliable network conditions while sustaining smooth **60fps** list virtualization.

## System Data Flow

```mermaid
flowchart LR
    API["Dog API v2\n/breeds (6 pages x 48)\n/groups (9 groups)\n/breeds/:id"] --> Retry["Retry Layer\nfetchJsonWithRetry\nExp Backoff + Jitter"]
    Retry --> Guards["Runtime Type Guards\nsrc/api/guards.ts\nunknown -> Strict Breed"]
    Guards --> Sync["Sync Orchestrator\nPromise.allSettled\nPartial Failure Merge"]
    Sync --> SQLite["SQLite Persistence\nexpo-sqlite (WAL)\nbreeds | groups | sync_metadata"]
    SQLite --> Store["Zustand Normalized Store\nbreedsById | summariesById\ngroupsById | syncStatus"]
    Store --> Filter["Filter & Section Engine\nsearchIndex + Multi-Filter\nSticky Group Sections"]
    Filter --> UI["FlashList v2 UI\nBreedListScreen\nBreedDetailScreen"]
    UI --> ImgCache["Tiered Image Cache\nimageCache.ts (LRU 50MB)\nthumb -> medium -> large"]
    Net["NetInfo + AppState"] --> Sync
```

## Layer Responsibilities

### 1. Defensive API & Ingestion Layer (`src/api/`)
- **`src/api/retry.ts`**: Wraps `fetch` with per-request `AbortController` timeouts (`EXPO_PUBLIC_API_TIMEOUT_MS`), exponential backoff with `±20%` jitter on transient failures (`408`, `429`, `5xx`, network drops), and immediate fail-fast on non-retryable `4xx` responses.
- **`src/api/guards.ts`**: Zero-`any` runtime parsers taking `unknown` payloads and enforcing strict domain invariants:
  - Normalizes inverted numeric ranges (`min > max`).
  - Handles real-world messy API records (`coat: {}`, `coat.type: 'wire'` when `coat.length: 'short'`, nullable `attribution.author` / `license_url`, missing `other_names` / `recognized_by`).
  - Derives deterministic `sizeBand` (`small | medium | large | giant`) from average weight (falling back to height).
  - Precomputes lowercase `searchIndex` (`name + otherNames`) and builds lightweight `BreedListSummary` projections for virtualized rows.
- **`src/api/dogApi.ts`**: Fetches page 1 first (`page[size]=48`) to read `meta.pagination.last` dynamically (6 pages for 283 records), emits page 1 immediately via `onPageFetched` for progressive hydration, and fetches remaining pages with bounded concurrency (`concurrency = 3`) under `Promise.allSettled`. Partial page failures still return all succeeded pages plus `failedPages[]`.

### 2. Local Persistence & Tiered Image Cache (`src/db/`, `src/services/`)
- **SQLite Schema (`src/db/schema.ts`, `src/db/breedRepository.ts`)**:
  - `groups`: `id (PK)`, `name`, `description`, `breed_count`
  - `breeds`: `id (PK)`, `name`, `group_id`, `size_band`, `coat_length`, `coat_type`, `hypoallergenic`, `search_index`, `payload_json`, `updated_at` with indexes on `group_id`, `name`, and `size_band`
  - `sync_metadata`: `key (PK)`, `value_json`, `updated_at`
  - `image_cache_index`: `cache_key (PK)`, `url`, `variant`, `local_uri`, `byte_size`, `last_accessed_at` with LRU index `idx_image_cache_lru`
  - Uses `PRAGMA journal_mode = WAL` and atomic transactions (`withTransactionAsync`). Falls back cleanly to `MemoryBreedRepository` on Expo Web and in Jest unit tests.
- **Tiered LRU Image Cache (`src/services/imageCache.ts`)**:
  - Resolves `thumb` for list rows, upgrades `thumb -> medium` for detail hero & swipeable gallery, and `medium -> large` in the fullscreen lightbox.
  - Deduplicates concurrent downloads for identical keys and enforces `EXPO_PUBLIC_IMAGE_CACHE_MAX_MB` (default `50 MB`) by evicting stale `large` → `medium` → `thumb` files first, preserving list thumbnails longest.

### 3. Normalized State & Sync Lifecycle (`src/store/`, `src/hooks/`)
- **Zustand Store (`src/store/useBreedStore.ts`)**: Holds normalized maps (`breedsById`, `summariesById`, `groupsById`) plus ordered IDs (`breedIds`, `groupIds`), multi-select filter state, and sync metadata/progress. Partial sync merges update incoming breeds without wiping cached records.
- **Offline Sync Hook (`src/hooks/useBreedSync.ts`)**:
  1. Immediately hydrates UI from SQLite on mount (`<300ms`).
  2. Subscribes to `@react-native-community/netinfo` to surface offline status and automatically trigger background sync when connectivity returns.
  3. Subscribes to `AppState` foreground transitions to refresh stale caches (`EXPO_PUBLIC_SYNC_STALE_MINUTES`).
- **Detail Enrichment Hook (`src/hooks/useBreedDetail.ts`)**: Serves cached breed details instantaneously offline and runs a background `GET /api/v2/breeds/:id` refresh via TanStack Query when online.

### 4. Presentation & Fault Isolation (`src/screens/`, `src/components/`)
- **Error Boundaries (`src/components/ErrorBoundary.tsx`)**: Wraps the root application, `BreedListScreen`, `BreedDetailScreen`, and each detail tab (`Overview`, `Traits`, `Gallery`) independently so a rendering fault in one panel never crashes navigation or sibling tabs.
- **Type-Safe Navigation (`src/navigation/RootNavigator.tsx`)**: React Navigation v7 native stack typed via `RootStackParamList` (`BreedList`, `BreedDetail`).
