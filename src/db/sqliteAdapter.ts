import * as SQLite from 'expo-sqlite';
import type { Breed, BreedGroup, SyncMetadata } from '../types/breed';
import type {
  CachedImageEntry,
  IBreedRepository,
  ImageVariant,
} from './breedRepository';
import { CREATE_SCHEMA_SQL, DB_NAME } from './schema';

const DEFAULT_SYNC_METADATA: SyncMetadata = {
  lastSyncedAt: null,
  totalRecords: 0,
  isPartial: false,
  failedPages: [],
  lastError: null,
};

const SYNC_METADATA_KEY = 'breeds_sync_v1';

interface BreedRow {
  payload_json: string;
}

interface GroupRow {
  id: string;
  name: string;
  description: string | null;
  breed_count: number;
}

interface SyncMetadataRow {
  value_json: string;
}

interface ImageCacheRow {
  cache_key: string;
  url: string;
  variant: string;
  local_uri: string;
  byte_size: number;
  last_accessed_at: number;
}

function isImageVariant(value: string): value is ImageVariant {
  return value === 'thumb' || value === 'medium' || value === 'large';
}

function parseJsonSafe<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export class SQLiteBreedRepository implements IBreedRepository {
  private dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
  private initialized = false;

  private async getDb(): Promise<SQLite.SQLiteDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = SQLite.openDatabaseAsync(DB_NAME);
    }
    const db = await this.dbPromise;
    if (!this.initialized) {
      await db.execAsync(CREATE_SCHEMA_SQL);
      this.initialized = true;
    }
    return db;
  }

  public async init(): Promise<void> {
    await this.getDb();
  }

  public async getAllGroups(): Promise<readonly BreedGroup[]> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<GroupRow>(
      'SELECT id, name, description, breed_count FROM groups ORDER BY name ASC'
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      breedCount: row.breed_count,
    }));
  }

  public async upsertGroups(groups: readonly BreedGroup[]): Promise<void> {
    if (groups.length === 0) return;
    const db = await this.getDb();
    await db.withTransactionAsync(async () => {
      for (const group of groups) {
        await db.runAsync(
          `INSERT INTO groups (id, name, description, breed_count)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             description = excluded.description,
             breed_count = excluded.breed_count`,
          group.id,
          group.name,
          group.description,
          group.breedCount
        );
      }
    });
  }

  public async getAllBreeds(): Promise<readonly Breed[]> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<BreedRow>(
      'SELECT payload_json FROM breeds ORDER BY name ASC'
    );
    const breeds: Breed[] = [];
    for (const row of rows) {
      const parsed = parseJsonSafe<Breed>(row.payload_json);
      if (parsed && typeof parsed.id === 'string' && typeof parsed.name === 'string') {
        breeds.push(parsed);
      }
    }
    return breeds;
  }

  public async getBreedById(id: string): Promise<Breed | null> {
    const db = await this.getDb();
    const row = await db.getFirstAsync<BreedRow>(
      'SELECT payload_json FROM breeds WHERE id = ? LIMIT 1',
      id
    );
    if (!row) return null;
    return parseJsonSafe<Breed>(row.payload_json);
  }

  public async upsertBreeds(breeds: readonly Breed[]): Promise<void> {
    if (breeds.length === 0) return;
    const db = await this.getDb();
    await db.withTransactionAsync(async () => {
      for (const breed of breeds) {
        await db.runAsync(
          `INSERT INTO breeds (
             id, name, group_id, size_band, coat_length, coat_type,
             hypoallergenic, search_index, payload_json, updated_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             group_id = excluded.group_id,
             size_band = excluded.size_band,
             coat_length = excluded.coat_length,
             coat_type = excluded.coat_type,
             hypoallergenic = excluded.hypoallergenic,
             search_index = excluded.search_index,
             payload_json = excluded.payload_json,
             updated_at = excluded.updated_at`,
          breed.id,
          breed.name,
          breed.groupId,
          breed.sizeBand,
          breed.coat.length,
          breed.coat.type,
          breed.hypoallergenic ? 1 : 0,
          breed.searchIndex,
          JSON.stringify(breed),
          breed.updatedAt
        );
      }
    });
  }

  public async upsertSingleBreed(breed: Breed): Promise<void> {
    await this.upsertBreeds([breed]);
  }

  public async getSyncMetadata(): Promise<SyncMetadata> {
    const db = await this.getDb();
    const row = await db.getFirstAsync<SyncMetadataRow>(
      'SELECT value_json FROM sync_metadata WHERE key = ? LIMIT 1',
      SYNC_METADATA_KEY
    );
    if (!row) return DEFAULT_SYNC_METADATA;
    const parsed = parseJsonSafe<SyncMetadata>(row.value_json);
    return parsed ?? DEFAULT_SYNC_METADATA;
  }

  public async setSyncMetadata(meta: SyncMetadata): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      `INSERT INTO sync_metadata (key, value_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_at = excluded.updated_at`,
      SYNC_METADATA_KEY,
      JSON.stringify(meta),
      Date.now()
    );
  }

  public async getCachedImage(cacheKey: string): Promise<CachedImageEntry | null> {
    const db = await this.getDb();
    const row = await db.getFirstAsync<ImageCacheRow>(
      `SELECT cache_key, url, variant, local_uri, byte_size, last_accessed_at
       FROM image_cache_index WHERE cache_key = ? LIMIT 1`,
      cacheKey
    );
    if (!row || !isImageVariant(row.variant)) return null;
    return {
      cacheKey: row.cache_key,
      url: row.url,
      variant: row.variant,
      localUri: row.local_uri,
      byteSize: row.byte_size,
      lastAccessedAt: row.last_accessed_at,
    };
  }

  public async upsertCachedImage(entry: CachedImageEntry): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      `INSERT INTO image_cache_index (
         cache_key, url, variant, local_uri, byte_size, last_accessed_at
       )
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(cache_key) DO UPDATE SET
         url = excluded.url,
         variant = excluded.variant,
         local_uri = excluded.local_uri,
         byte_size = excluded.byte_size,
         last_accessed_at = excluded.last_accessed_at`,
      entry.cacheKey,
      entry.url,
      entry.variant,
      entry.localUri,
      entry.byteSize,
      entry.lastAccessedAt
    );
  }

  public async touchCachedImage(cacheKey: string, accessedAt: number): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      'UPDATE image_cache_index SET last_accessed_at = ? WHERE cache_key = ?',
      accessedAt,
      cacheKey
    );
  }

  public async listCachedImagesLRU(): Promise<readonly CachedImageEntry[]> {
    const db = await this.getDb();
    const rows = await db.getAllAsync<ImageCacheRow>(
      `SELECT cache_key, url, variant, local_uri, byte_size, last_accessed_at
       FROM image_cache_index ORDER BY last_accessed_at ASC`
    );
    const entries: CachedImageEntry[] = [];
    for (const row of rows) {
      if (!isImageVariant(row.variant)) continue;
      entries.push({
        cacheKey: row.cache_key,
        url: row.url,
        variant: row.variant,
        localUri: row.local_uri,
        byteSize: row.byte_size,
        lastAccessedAt: row.last_accessed_at,
      });
    }
    return entries;
  }

  public async deleteCachedImage(cacheKey: string): Promise<void> {
    const db = await this.getDb();
    await db.runAsync('DELETE FROM image_cache_index WHERE cache_key = ?', cacheKey);
  }

  public async clearCachedImages(): Promise<void> {
    const db = await this.getDb();
    await db.runAsync('DELETE FROM image_cache_index');
  }
}

export function createNativeSQLiteRepository(): IBreedRepository | null {
  return new SQLiteBreedRepository();
}
