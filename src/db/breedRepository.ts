import type { Breed, BreedGroup, SyncMetadata } from '../types/breed';
import { createNativeSQLiteRepository } from './sqliteAdapter';

export type ImageVariant = 'thumb' | 'medium' | 'large';

export interface CachedImageEntry {
  readonly cacheKey: string;
  readonly url: string;
  readonly variant: ImageVariant;
  readonly localUri: string;
  readonly byteSize: number;
  readonly lastAccessedAt: number;
}

export interface IBreedRepository {
  init(): Promise<void>;
  getAllGroups(): Promise<readonly BreedGroup[]>;
  upsertGroups(groups: readonly BreedGroup[]): Promise<void>;
  getAllBreeds(): Promise<readonly Breed[]>;
  getBreedById(id: string): Promise<Breed | null>;
  upsertBreeds(breeds: readonly Breed[]): Promise<void>;
  upsertSingleBreed(breed: Breed): Promise<void>;
  getSyncMetadata(): Promise<SyncMetadata>;
  setSyncMetadata(meta: SyncMetadata): Promise<void>;
  getCachedImage(cacheKey: string): Promise<CachedImageEntry | null>;
  upsertCachedImage(entry: CachedImageEntry): Promise<void>;
  touchCachedImage(cacheKey: string, accessedAt: number): Promise<void>;
  listCachedImagesLRU(): Promise<readonly CachedImageEntry[]>;
  deleteCachedImage(cacheKey: string): Promise<void>;
  clearCachedImages(): Promise<void>;
}

const DEFAULT_SYNC_METADATA: SyncMetadata = {
  lastSyncedAt: null,
  totalRecords: 0,
  isPartial: false,
  failedPages: [],
  lastError: null,
};

function parseJsonSafe<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Lightweight Web localStorage / in-memory fallback repository so Expo Web
 * previews and unit tests run offline without native SQLite WASM worker overhead.
 */
export class MemoryBreedRepository implements IBreedRepository {
  private groups = new Map<string, BreedGroup>();
  private breeds = new Map<string, Breed>();
  private syncMeta: SyncMetadata = DEFAULT_SYNC_METADATA;
  private imageIndex = new Map<string, CachedImageEntry>();
  private readonly storagePrefix: string | null;

  constructor(enableLocalStorage = false) {
    this.storagePrefix =
      enableLocalStorage && typeof globalThis.localStorage !== 'undefined'
        ? 'tripare_dog_breeds_'
        : null;
  }

  public async init(): Promise<void> {
    if (!this.storagePrefix) return;
    try {
      const rawGroups = globalThis.localStorage.getItem(`${this.storagePrefix}groups`);
      if (rawGroups) {
        const parsed = parseJsonSafe<BreedGroup[]>(rawGroups);
        parsed?.forEach((g) => this.groups.set(g.id, g));
      }
      const rawBreeds = globalThis.localStorage.getItem(`${this.storagePrefix}breeds`);
      if (rawBreeds) {
        const parsed = parseJsonSafe<Breed[]>(rawBreeds);
        parsed?.forEach((b) => this.breeds.set(b.id, b));
      }
      const rawSync = globalThis.localStorage.getItem(`${this.storagePrefix}sync`);
      if (rawSync) {
        const parsed = parseJsonSafe<SyncMetadata>(rawSync);
        if (parsed) this.syncMeta = parsed;
      }
    } catch {
      // Ignore storage quota or private browsing errors on web fallback
    }
  }

  private persistWeb(key: string, data: unknown): void {
    if (!this.storagePrefix) return;
    try {
      globalThis.localStorage.setItem(`${this.storagePrefix}${key}`, JSON.stringify(data));
    } catch {
      // Ignore quota exceeded
    }
  }

  public async getAllGroups(): Promise<readonly BreedGroup[]> {
    return Array.from(this.groups.values()).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    );
  }

  public async upsertGroups(groups: readonly BreedGroup[]): Promise<void> {
    for (const group of groups) {
      this.groups.set(group.id, group);
    }
    this.persistWeb('groups', Array.from(this.groups.values()));
  }

  public async getAllBreeds(): Promise<readonly Breed[]> {
    return Array.from(this.breeds.values()).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    );
  }

  public async getBreedById(id: string): Promise<Breed | null> {
    return this.breeds.get(id) ?? null;
  }

  public async upsertBreeds(breeds: readonly Breed[]): Promise<void> {
    for (const breed of breeds) {
      this.breeds.set(breed.id, breed);
    }
    this.persistWeb('breeds', Array.from(this.breeds.values()));
  }

  public async upsertSingleBreed(breed: Breed): Promise<void> {
    await this.upsertBreeds([breed]);
  }

  public async getSyncMetadata(): Promise<SyncMetadata> {
    return this.syncMeta;
  }

  public async setSyncMetadata(meta: SyncMetadata): Promise<void> {
    this.syncMeta = meta;
    this.persistWeb('sync', meta);
  }

  public async getCachedImage(cacheKey: string): Promise<CachedImageEntry | null> {
    return this.imageIndex.get(cacheKey) ?? null;
  }

  public async upsertCachedImage(entry: CachedImageEntry): Promise<void> {
    this.imageIndex.set(entry.cacheKey, entry);
  }

  public async touchCachedImage(cacheKey: string, accessedAt: number): Promise<void> {
    const existing = this.imageIndex.get(cacheKey);
    if (existing) {
      this.imageIndex.set(cacheKey, { ...existing, lastAccessedAt: accessedAt });
    }
  }

  public async listCachedImagesLRU(): Promise<readonly CachedImageEntry[]> {
    return Array.from(this.imageIndex.values()).sort(
      (a, b) => a.lastAccessedAt - b.lastAccessedAt
    );
  }

  public async deleteCachedImage(cacheKey: string): Promise<void> {
    this.imageIndex.delete(cacheKey);
  }

  public async clearCachedImages(): Promise<void> {
    this.imageIndex.clear();
  }
}

let activeRepository: IBreedRepository | null = null;

export function getBreedRepository(): IBreedRepository {
  if (!activeRepository) {
    activeRepository =
      createNativeSQLiteRepository() ?? new MemoryBreedRepository(true);
  }
  return activeRepository;
}

export function setBreedRepositoryForTesting(repo: IBreedRepository | null): void {
  activeRepository = repo;
}
