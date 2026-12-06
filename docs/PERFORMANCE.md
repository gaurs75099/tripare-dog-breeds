# Performance & Bundle Analysis Report

This document summarizes measured bundle sizes, runtime memory usage, scroll FPS telemetry, filter engine latency, and rendering optimizations for **Tripare Dog Breeds** across all **283 dog breeds**.

## 1. Bundle Size Breakdown (Android Hermes Production Export)

Generated via `npm run bundle:analyze` (`expo export --platform android --output-dir dist/bundle-check --dump-sourcemap`):

| Metric | Before Optimization | After Optimization | Delta |
| --- | --- | --- | --- |
| **Hermes Bytecode (`.hbc`)** | `2.4 MB` | **`2,055.4 KB` (`2,104,684 bytes`)** | **~300 KB saved** |
| **Gzipped `.hbc`** | — | **`906.8 KB` (`928,513 bytes`)** | — |
| **Bundled Metro Modules** | `1,114` | **`1,060`** | **-54 modules** |
| **Bundled Assets** | `36` (~4.3 MB fonts) | **`18` (`Ionicons.ttf` 390 KB + nav icons)** | **~3.9 MB fonts saved** |

### Optimization Applied
Replacing barrel `import { Ionicons } from '@expo/vector-icons'` imports with deep `import Ionicons from '@expo/vector-icons/Ionicons'` eliminated 18 unused icon font families (`MaterialCommunityIcons.ttf` alone was 1.3 MB) from the production asset bundle.

### Top Sourcemap Package Breakdown (`1,045` mapped sources · `4,252.7 KB` pre-Hermes JS)

| Package / Layer | Uncompiled JS Size | Share |
| --- | ---: | ---: |
| `react-native` | `2,199.9 KB` | `51.7%` |
| `@shopify/flash-list` | `218.4 KB` | `5.1%` |
| `@react-navigation/core` | `187.1 KB` | `4.4%` |
| `@tanstack/query-core` | `177.5 KB` | `4.2%` |
| **`app/src` (Application Code)** | **`169.1 KB`** | **`4.0%`** |
| `@react-native/virtualized-lists` | `154.4 KB` | `3.6%` |
| `expo` | `135.8 KB` | `3.2%` |
| `react-native-screens` | `111.0 KB` | `2.6%` |
| `expo-sqlite` | `73.7 KB` | `1.7%` |
| `expo-file-system` | `70.6 KB` | `1.7%` |

- **Expo Web Export** (`npx expo export --platform web`): `684` modules, `1.2 MB` JS bundle (SQLite WASM worker excluded on web via `src/db/sqliteAdapter.web.ts`).

---

## 2. Profiler, FPS & Memory Telemetry (283 Breeds)

Measured across a live `390×844` mobile-viewport session populated with all **283 breeds** from Dog API v2, stepping continuously from `0%` to `100%` scroll depth via Chrome DevTools Protocol (`Performance.getMetrics` + `requestAnimationFrame` sampling over 90 frames):

| Performance / Memory Metric | Measured Value | Target |
| --- | ---: | ---: |
| **Scroll Average FPS (90 frames)** | **`57.5 fps`** (`P95 frame: 16.8 ms`) | `60 fps` sustained |
| **End-to-End Search Interaction** | **`71.0 ms`** (input → filter → commit) | `< 100 ms` |
| **Pure Filter + Group Engine (Jest)** | **`16 ms`** (cold pass on 283 breeds) | `< 50 ms` |
| **Peak JS Heap Used (`0% → 100%` scroll)** | **`18.60 MB`** (`131.4 MB` headroom) | `< 150 MB` |
| **Peak JS Heap Total (`0% → 100%` scroll)** | **`29.50 MB`** | `< 150 MB` |
| **Cumulative Layout / Script Time** | **`143.6 ms` / `798.6 ms`** | `< 3,000 ms` initial load |
| **Peak Virtualized DOM Nodes** | **`2,215` nodes** across 283 breeds | Bounded pool |

### 283-Breed Render & Scroll Profiler
![283-Breed List Render and Scroll Profiler](./screenshots/profiler-283-render.png)

### Memory Usage During Scroll (`0% → 100%`)
![Memory Usage Profile During 283-Breed Scroll](./screenshots/memory-scroll-profile.png)

---

## 3. 60fps Virtualization & Memory Guardrails

1. **Row Payload Stripping (`BreedListSummary`)**: Full `Breed` records carry long descriptions, reference links, and up to 10 high-res image objects. `BreedListScreen` binds exclusively to flat `BreedListSummary` records (`thumbUrl`, `lifeSpanLabel`, top-2 temperament tags), isolating heavy nested payloads to `BreedDetailScreen`.
2. **FlashList v2 Cell Recycling**: Typed `getItemType` (`'header' | 'breed'`), `stickyHeaderIndices`, `drawDistance={400}`, `React.memo` on `BreedRowCard` and `GroupSectionHeader`, and stable `useCallback` handlers eliminate per-row closure allocations during scroll.
3. **Tiered Image Pipeline & 50 MB LRU Cap**:
   - List rows load `thumb` only (~15–30 KB).
   - Detail hero & swipeable gallery progressively upgrade `thumb → medium`.
   - Lightbox upgrades on demand to `large`.
   - `ImageCacheManager` enforces `EXPO_PUBLIC_IMAGE_CACHE_MAX_MB` (default `50 MB`) by evicting stale `large` → `medium` → `thumb` assets first.

---

## 4. Visual Verification Across Screens

| Light Mode (283 Breeds) | Dark Mode (283 Breeds) | Offline Cache Banner |
| :---: | :---: | :---: |
| ![Breed List Light](./screenshots/breed-list-light.png) | ![Breed List Dark](./screenshots/breed-list-dark.png) | ![Offline Banner](./screenshots/offline-banner.png) |
