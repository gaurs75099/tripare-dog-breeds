# Tripare AI — Dog Breed Explorer

A production-grade, offline-first **React Native + TypeScript (Expo)** mobile application for exploring all **283 dog breeds** and **9 breed groups** from [Dog API v2](https://dogapi.dog/docs/api-v2). Built for resilient network recovery, strict runtime type safety (zero `any`), and smooth 60fps virtualized scrolling.

---

## Quick Start

```bash
npm install
cp .env.example .env
npm run ios   # or npm run android
```

Additional developer scripts:

```bash
npm run web        # Run in browser via Expo Web
npm test           # Run Jest unit, integration, and profiler tests
npm run typecheck  # Strict TypeScript verification (tsc --noEmit)
npm run lint       # ESLint check (enforces zero explicit `any`)
```

---

## Architecture Overview

**Tripare Dog Breeds** separates network ingestion, persistent local storage, normalized in-memory state, and virtualized presentation into strictly typed layers inside `src/`. On launch, the UI hydrates immediately from local SQLite (`expo-sqlite` in WAL mode on iOS/Android, with an automatic `localStorage`/in-memory adapter on Web) so all 283 breeds are browsable offline with zero network dependency.

When connectivity is available—on initial launch, when `@react-native-community/netinfo` detects a reconnect, on foreground return (`AppState`), or on pull-to-refresh—the sync orchestrator fetches the 9 breed groups alongside the 6 paginated breed pages (`page[size]=48`) with bounded concurrency, exponential backoff + jitter, and `Promise.allSettled` partial-failure recovery. Incoming records pass through `unknown`-based runtime guards (`src/api/guards.ts`) that normalize messy API quirks (`coat: {}`, `coat.type: 'wire'`, nullable image attributions, inverted numeric ranges) before atomically upserting into SQLite and merging into the normalized Zustand store.

```mermaid
flowchart LR
    API["Dog API v2\n/breeds (6 pages x 48)\n/groups (9 groups)\n/breeds/:id"] --> Retry["Retry + Backoff\nfetchJsonWithRetry"]
    Retry --> Guards["Runtime Guards\nsrc/api/guards.ts\nunknown -> Strict Types"]
    Guards --> Sync["Sync Orchestrator\nPromise.allSettled\nPartial Merge"]
    Sync --> SQLite["SQLite (WAL)\nbreeds | groups\nsync_metadata | image_cache_index"]
    SQLite --> Store["Zustand Normalized Store\nbreedsById | summariesById\ngroupsById"]
    Store --> Engine["Filter & Section Engine\nsearchIndex + Multi-Filter"]
    Engine --> UI["FlashList v2 UI\nBreedListScreen -> BreedDetailScreen"]
```

**Data Flow (`API → Cache → UI`):**
1. **API**: `fetchAllBreedsPaginated` fetches page 1 first, reads `meta.pagination.last`, emits page 1 immediately for progressive display, and fetches remaining pages concurrently (`concurrency = 3`).
2. **Cache**: `SQLiteBreedRepository` persists normalized payloads and `sync_metadata` (`lastSyncedAt`, `isPartial`, `failedPages`), while `ImageCacheManager` manages a 50 MB LRU disk cache for `thumb` / `medium` / `large` image variants.
3. **UI**: `useBreedStore` projects full `Breed` objects into lean `BreedListSummary` rows for `FlashList`, while `BreedDetailScreen` reads rich nested data (`Overview`, `Traits`, `Gallery`) from `breedsById` and refreshes the active breed via `GET /api/v2/breeds/:id`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DECISIONS.md](docs/DECISIONS.md) for deep-dive diagrams and schema definitions.

---

## Key Technical Decisions

- **State Management — Zustand + TanStack Query v5**: Zustand holds normalized entity maps (`breedsById`, `summariesById`, `groupsById`), multi-select filter state, and sync status with atomic selector subscriptions, while TanStack Query manages sync mutations and per-breed `GET /api/v2/breeds/:id` background enrichment.
- **Database — `expo-sqlite` (WAL Mode)**: Relational indexed tables (`breeds`, `groups`, `sync_metadata`, `image_cache_index`) avoid AsyncStorage's Android CursorWindow limits, support atomic transactions across 6-page syncs, and co-locate LRU image cache accounting.
- **Offline Sync & Partial Failure Strategy**:
  - Hydrates immediately from SQLite on boot and displays live freshness (`"Last synced 2 hours ago"`).
  - Auto-syncs when offline → online transitions occur or when returning to foreground past `EXPO_PUBLIC_SYNC_STALE_MINUTES`.
  - Uses `Promise.allSettled` across paginated requests so if e.g. page 4 fails, pages 1–3, 5–6 merge into SQLite alongside existing cached breeds and surface a retryable warning banner instead of discarding data.
- **283-Row Payload Richness vs Row Count**: Each row's underlying API record holds descriptions, origins, 11 traits, and up to 10 image objects; projecting flat `BreedListSummary` items + deep-importing `@expo/vector-icons/Ionicons` keeps virtualized scrolling at 60fps and saves ~3.9 MB of unused icon font assets.

---

## Performance Report

Full profiling details are documented in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

| Metric | Measured Result | Target |
| --- | --- | --- |
| **Android Hermes Bundle (`.hbc`)** | **`2,055.4 KB`** (`906.8 KB` gzipped, `1,060` modules) | Compact production bundle |
| **App Source Footprint (`src/`)** | **`169.1 KB`** (`4.0%` of pre-Hermes JS) | Lean app code |
| **Asset Optimization (`Ionicons` deep import)** | **`~3.9 MB`** font assets eliminated (`36 → 18` assets) | Minimal binary bloat |
| **Scroll FPS (283 Breeds, 90 frames)** | **`57.5 fps`** average (`P95 frame: 16.8 ms`) | `60 fps` sustained |
| **Peak JS Heap During Scroll (`0% → 100%`)** | **`18.60 MB`** used (`29.50 MB` total, `2,215` peak nodes) | `< 150 MB` |
| **Filter + Group Engine (283 Breeds)** | **`16 ms`** cold Jest pass (`71.0 ms` end-to-end UI filter) | Instant UI filtering |

| 283-Breed Render & Scroll Profiler | Memory Usage During 283-Breed Scroll |
| :---: | :---: |
| ![Profiler 283 Render](docs/screenshots/profiler-283-render.png) | ![Memory Usage Profile](docs/screenshots/memory-scroll-profile.png) |

---

## Screenshots

| Breed List (Light Mode) | Breed List (Dark Mode) | Multi-Select Filters Applied |
| :---: | :---: | :---: |
| ![Breed List Light](docs/screenshots/breed-list-light.png) | ![Breed List Dark](docs/screenshots/breed-list-dark.png) | ![Filters Applied](docs/screenshots/filters-applied.png) |

| Breed Detail — Traits Visual Scales | Breed Detail — Gallery & Attribution | Offline Mode Banner |
| :---: | :---: | :---: |
| ![Breed Detail Traits](docs/screenshots/breed-detail-traits.png) | ![Breed Detail Gallery](docs/screenshots/breed-detail-gallery.png) | ![Offline Banner](docs/screenshots/offline-banner.png) |

---

## Bonus Features Included

- **Maestro E2E Critical Flow**: [`.maestro/critical-flow.yaml`](.maestro/critical-flow.yaml) covers search, breed selection, and detail tab traversal (`Overview` → `Traits` → `Gallery` + attribution verification).
- **Accessibility**: Screen reader `accessibilityRole`, `accessibilityLabel`, `accessibilityHint`, `accessibilityState`, `accessibilityLiveRegion="polite"` on offline/sync banners, and minimum `44×44` interactive hit targets.
- **GitHub Actions CI**: [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `tsc --noEmit`, `eslint`, and `npm test` on every push and pull request.
