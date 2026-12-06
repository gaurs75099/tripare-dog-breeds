import type { IBreedRepository } from './breedRepository';

/**
 * Web builds intentionally avoid bundling `wa-sqlite.wasm` and use
 * `MemoryBreedRepository` backed by browser `localStorage`.
 */
export function createNativeSQLiteRepository(): IBreedRepository | null {
  return null;
}
