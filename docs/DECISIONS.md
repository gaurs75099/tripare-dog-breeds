# Technical Decisions & Trade-Offs

## 1. State Management: Zustand + TanStack Query v5
- **Decision**: Use **Zustand** for normalized client/cache state (`breedsById`, `summariesById`, `groupsById`, filters, theme, sync status) paired with **TanStack Query** for async mutation/single-breed query lifecycle (`useBreedSync`, `useBreedDetail`).
- **Why not Redux Toolkit / Jotai / Context+Reducer?**
  - *Context + Reducer* triggers broad subtree re-renders when filter or sync progress updates unless heavily split into multiple contexts.
  - *Redux Toolkit* adds slice/boilerplate ceremony unnecessary for a 2-screen offline-first explorer.
  - *Zustand* provides atomic selector subscriptions (`useBreedStore((s) => s.breedsById[breedId])`) with ~1KB footprint and zero Provider nesting, while TanStack Query handles deduplicated single-breed detail enrichment and retry/refetch triggers cleanly.

## 2. Persistence: `expo-sqlite` (WAL) vs AsyncStorage / WatermelonDB
- **Decision**: Use **`expo-sqlite`** with `PRAGMA journal_mode = WAL` and indexed relational columns (`group_id`, `size_band`, `name`) storing normalized JSON payloads, plus a `MemoryBreedRepository` adapter for Expo Web and Jest.
- **Rationale**:
  - `AsyncStorage` requires reading/deserializing one giant multi-megabyte JSON blob on startup and is constrained by Android's 6MB CursorWindow default limit. Storing 283 breeds × up to 10 image objects + descriptions + sources (~1.6 MB raw JSON) in SQLite rows avoids CursorWindow limits, enables atomic per-page/per-breed upserts (`upsertSingleBreed`), and supports indexed `image_cache_index` LRU tracking in the same database.
  - *WatermelonDB* requires custom JSI native setup and heavy decorator models overkill for a 283-record catalog.

## 3. Virtualization & Payload Richness Trade-Off (283 Breeds at 60fps)
> **Critical Architectural Call-Out**: Scrolling 283 records is **not** a raw row-count problem—it is a **payload richness per row** problem.

Each raw `Breed` record from Dog API v2 carries:
- Long narrative `description` & `sources[]`
- `origin`, `coat` (`colors[]`), `otherNames[]`, `recognizedBy[]`
- `11` numeric traits + `temperament[]`
- Up to `10` image objects (`url`, `thumb`, `medium`, `large`, and `attribution` metadata)

Passing full `Breed` objects directly into list cells causes expensive prop equality checks, closure reallocations, and large memory retention across recycled cell pools.

**How we solved it**:
1. **Flat Row Projection (`BreedListSummary`)**: When normalizing into `useBreedStore`, we project each `Breed` into a flat, memory-lean `BreedListSummary` containing only what `BreedRowCard` renders (`id`, `name`, `groupId`, `sizeBand`, `coatLength`, `coatType`, `hypoallergenic`, `lifeSpanLabel`, `thumbUrl`, top-2 `temperamentPreview`, `searchIndex`, and 6 filterable numeric trait values). Full descriptions, sources, and 9–10 gallery images stay isolated in `breedsById` and are only read on `BreedDetailScreen`.
2. **FlashList v2 Cell Recycling**: `BreedListScreen` uses `@shopify/flash-list` with `getItemType` (`'header' | 'breed'`), `stickyHeaderIndices`, `drawDistance={400}`, `React.memo` on `BreedRowCard` and `GroupSectionHeader`, and a single stable `useCallback` navigation handler (`onPress(id, name)`), eliminating per-row inline closures during scroll.
3. **Fast ASCII Comparator**: `breedFilterEngine.ts` avoids `String.prototype.localeCompare` inside sort loops, keeping filter + section grouping for all 283 records in the low single-digit milliseconds.

## 4. Real-World Messy Dog API v2 Data Handling
Auditing the live `/api/v2/breeds?page[size]=48` dataset revealed several real-world quirks that informed our parsers (`src/api/guards.ts`) and filter engine (`src/services/breedFilterEngine.ts`):
- **Default Page Size**: Without `page[size]=48`, `/api/v2/breeds` defaults to 30/page (10 pages). Explicitly passing `page[size]=48` yields 6 pages cleanly, and `fetchAllBreedsPaginated` reads `meta.pagination.last` dynamically so page count changes never break sync.
- **`coat.type: 'wire'` vs `coat.length`**: In the live API, `coat.length` only contains `'short' | 'medium' | 'long' | 'hairless' | undefined`, while `'wire'` lives in `coat.type` (e.g., Affenpinscher has `length: 'short', type: 'wire'`; Airedale Terrier has `length: 'medium', type: 'wire'`). Additionally, some breeds (e.g., Bavarian Mountain Scent Hound) return `coat: {}`. Our `matchesCoatFilter` explicitly matches `'wire'` against `coatType === 'wire' || coatLength === 'wire'`.
- **`exercise_minutes` Scale**: 10 traits are `1–5` ratings, while `exercise_minutes` spans `20–120` minutes/day. `TraitsTab` renders the 10 five-point traits with `TraitScaleBar` and `exercise_minutes` with a dedicated `ExerciseScaleBar` (`0–120+ min/day`).
- **Nullable Image Attribution**: 61 images in the live dataset have `attribution.author: null` and several Public Domain entries have `license_url: null`. `parseAttribution` accepts nullable fields and UI renders `"Unknown author"` and non-linked license labels cleanly without dropping attribution.

## 5. Size Band Bucket Derivation
Dog API v2 provides `male_weight`, `female_weight` (kg), and `male_height`, `female_height` (cm) rather than a categorical size label. `deriveSizeBand` computes the midpoint of `maleWeight ?? femaleWeight` (falling back to `maleHeight ?? femaleHeight`):
- **Small**: `< 10 kg` (or `< 30 cm`)
- **Medium**: `10 – <25 kg` (or `30 – <50 cm`)
- **Large**: `25 – <45 kg` (or `50 – <65 cm`)
- **Giant**: `>= 45 kg` (or `>= 65 cm`)

## 6. Tiered Image Caching & LRU Eviction Strategy
Each breed carries up to 10 images with `thumb`, `medium`, `large`, and `url` variants. Caching all `large` variants upfront for 283 breeds (~2,000+ images) would blow mobile disk and memory budgets.
- **List Screen (`BreedRowCard`)**: Strictly loads & caches `thumb` (`68×68` display).
- **Detail Screen (`Hero` & `GalleryTab`)**: Displays `thumb` instantly as placeholder and upgrades to `medium`.
- **Fullscreen Lightbox (`ImageLightboxModal`)**: Upgrades on demand to `large` (`medium` placeholder).
- **Bounded 50MB Disk LRU (`ImageCacheManager`)**: Tracks cached bytes in SQLite (`image_cache_index`). When total size exceeds `EXPO_PUBLIC_IMAGE_CACHE_MAX_MB`, eviction prioritizes stale `large` → `medium` → `thumb` files so scrolling thumbnails stay cached offline.

## 7. Navigation: React Navigation v7 Native Stack
- **Decision**: `@react-navigation/native` + `@react-navigation/native-stack` typed via `RootStackParamList`.
- **Rationale**: Keeps all application modules neatly inside `src/` (matching the deliverables repo structure), gives native platform transitions (`react-native-screens`), and guarantees compile-time route parameter type safety.
