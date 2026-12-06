import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { ENV } from '../config/env';
import {
  getBreedRepository,
  type CachedImageEntry,
  type IBreedRepository,
  type ImageVariant,
} from '../db/breedRepository';
import type { BreedImage } from '../types/breed';

export const WEB_IMAGE_CACHE_NAME = 'tripare-breed-images-v1';

export interface ImageCacheFileAdapter {
  ensureCacheDir(): Promise<void>;
  fileExists(localUri: string): Promise<boolean>;
  downloadToCache(url: string, cacheKey: string): Promise<{ localUri: string; byteSize: number }>;
  deleteFile(localUri: string): Promise<void>;
  clearCacheDir(): Promise<void>;
}

export interface ImageCacheStats {
  readonly totalBytes: number;
  readonly entryCount: number;
  readonly maxBytes: number;
}

export interface ResolveImageOptions {
  readonly offline?: boolean;
}

export interface PrefetchOptions {
  readonly concurrency?: number;
  readonly isOffline?: () => boolean;
}

export function getVariantUrl(image: BreedImage, variant: ImageVariant): string {
  if (variant === 'thumb') {
    return image.thumb ?? image.medium ?? image.url;
  }
  if (variant === 'medium') {
    return image.medium ?? image.large ?? image.thumb ?? image.url;
  }
  return image.large ?? image.medium ?? image.url ?? image.thumb ?? '';
}

export function buildImageCacheKey(url: string, variant: ImageVariant): string {
  let hash = 2166136261;
  for (let i = 0; i < url.length; i += 1) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = (hash >>> 0).toString(36);
  return `${variant}_${unsigned}_${url.length}`;
}

class ExpoImageCacheFileAdapter implements ImageCacheFileAdapter {
  private dirChecked = false;

  private getCacheDir(): Directory {
    return new Directory(Paths.cache, 'breed-images');
  }

  public async ensureCacheDir(): Promise<void> {
    if (this.dirChecked) return;
    const dir = this.getCacheDir();
    if (!dir.exists) {
      dir.create({ idempotent: true, intermediates: true });
    }
    this.dirChecked = true;
  }

  public async fileExists(localUri: string): Promise<boolean> {
    try {
      const file = new File(localUri);
      return file.exists;
    } catch {
      return false;
    }
  }

  public async downloadToCache(
    url: string,
    cacheKey: string
  ): Promise<{ localUri: string; byteSize: number }> {
    await this.ensureCacheDir();
    const dir = this.getCacheDir();
    const destination = new File(dir, `${cacheKey}.img`);
    const downloaded = await File.downloadFileAsync(url, destination, {
      idempotent: true,
    });
    const info = downloaded.info();
    const byteSize = typeof info.size === 'number' && info.size > 0 ? info.size : 48_000;
    return {
      localUri: downloaded.uri,
      byteSize,
    };
  }

  public async deleteFile(localUri: string): Promise<void> {
    try {
      const file = new File(localUri);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore already-deleted files
    }
  }

  public async clearCacheDir(): Promise<void> {
    try {
      const dir = this.getCacheDir();
      if (dir.exists) {
        dir.delete();
      }
      this.dirChecked = false;
    } catch {
      // Ignore cleanup failures
    }
  }
}

const EVICTION_PRIORITY: Record<ImageVariant, number> = {
  large: 0,
  medium: 1,
  thumb: 2,
};

/**
 * Tiered, size-bounded LRU image disk cache.
 * - List rows resolve/cache `thumb` (~15-30 KB each).
 * - Detail hero & gallery swipe resolve/cache `medium`.
 * - Fullscreen lightbox upgrades to `large`.
 * - Eviction prioritizes stale `large` -> `medium` -> `thumb` entries when exceeding `maxBytes`.
 */
export class ImageCacheManager {
  private readonly inflight = new Map<string, Promise<string | null>>();
  private readonly memoryIndex = new Map<string, string>();
  private totalCachedBytes = 0;
  private readonly maxBytes: number;
  private readonly repoProvider: () => IBreedRepository;
  private readonly fs: ImageCacheFileAdapter;

  constructor(options?: {
    readonly maxBytes?: number;
    readonly repoProvider?: () => IBreedRepository;
    readonly fileAdapter?: ImageCacheFileAdapter;
  }) {
    this.maxBytes = options?.maxBytes ?? ENV.imageCacheMaxBytes;
    this.repoProvider = options?.repoProvider ?? getBreedRepository;
    this.fs = options?.fileAdapter ?? new ExpoImageCacheFileAdapter();
  }

  /**
   * Loads existing cached URIs from SQLite into an in-memory map so rows
   * resolve to local `file://` URIs synchronously on first render when offline.
   */
  public async hydrateMemoryIndex(): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      const repo = this.repoProvider();
      const entries = await repo.listCachedImagesLRU();
      let bytes = 0;
      for (const entry of entries) {
        this.memoryIndex.set(entry.cacheKey, entry.localUri);
        bytes += entry.byteSize;
      }
      this.totalCachedBytes = bytes;
    } catch {
      // Non-fatal; async lookup handles fallback
    }
  }

  public getCachedUriSync(url: string | null | undefined, variant: ImageVariant): string | null {
    if (!url) return null;
    if (Platform.OS === 'web') return url;
    const cacheKey = buildImageCacheKey(url, variant);
    return this.memoryIndex.get(cacheKey) ?? null;
  }

  public countCachedGalleryImages(images: readonly BreedImage[]): number {
    if (Platform.OS === 'web') return images.length;
    let count = 0;
    for (const img of images) {
      const medUrl = getVariantUrl(img, 'medium');
      const thumbUrl = getVariantUrl(img, 'thumb');
      if (
        (medUrl && this.memoryIndex.has(buildImageCacheKey(medUrl, 'medium'))) ||
        (thumbUrl && this.memoryIndex.has(buildImageCacheKey(thumbUrl, 'thumb')))
      ) {
        count += 1;
      }
    }
    return count;
  }

  private async cacheWebImage(url: string): Promise<void> {
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(WEB_IMAGE_CACHE_NAME);
      const existing = await cache.match(url, { ignoreVary: true });
      if (existing) return;
      const response = await fetch(url, { mode: 'no-cors' });
      if (response && (response.ok || response.type === 'opaque')) {
        await cache.put(url, response);
      }
    } catch {
      // Ignore network/cache errors on web prefetch
    }
  }

  public async resolveImageUri(
    url: string,
    variant: ImageVariant,
    now = Date.now(),
    options?: ResolveImageOptions
  ): Promise<string | null> {
    if (!url) return null;

    if (Platform.OS === 'web') {
      if (!options?.offline) {
        void this.cacheWebImage(url);
      }
      return url;
    }

    const cacheKey = buildImageCacheKey(url, variant);
    // Fast-path: return immediately from memoryIndex without hitting SQLite/FS bridge during scroll
    const memHit = this.memoryIndex.get(cacheKey);
    if (memHit) {
      return memHit;
    }

    const repo = this.repoProvider();

    const existing = await repo.getCachedImage(cacheKey);
    if (existing) {
      const existsOnDisk = await this.fs.fileExists(existing.localUri);
      if (existsOnDisk) {
        this.memoryIndex.set(cacheKey, existing.localUri);
        await repo.touchCachedImage(cacheKey, now);
        return existing.localUri;
      }
      this.memoryIndex.delete(cacheKey);
      await repo.deleteCachedImage(cacheKey);
    }

    if (options?.offline) {
      return null;
    }

    const pending = this.inflight.get(cacheKey);
    if (pending) {
      return pending;
    }

    const task = this.downloadAndRecord(url, variant, cacheKey, now).finally(() => {
      this.inflight.delete(cacheKey);
    });
    this.inflight.set(cacheKey, task);
    return task;
  }

  private async downloadAndRecord(
    url: string,
    variant: ImageVariant,
    cacheKey: string,
    now: number
  ): Promise<string> {
    const repo = this.repoProvider();
    try {
      const { localUri, byteSize } = await this.fs.downloadToCache(url, cacheKey);
      const entry: CachedImageEntry = {
        cacheKey,
        url,
        variant,
        localUri,
        byteSize,
        lastAccessedAt: now,
      };
      this.memoryIndex.set(cacheKey, localUri);
      this.totalCachedBytes += byteSize;
      await repo.upsertCachedImage(entry);
      if (this.totalCachedBytes > this.maxBytes) {
        await this.enforceSizeBudget();
      }
      return localUri;
    } catch {
      // Fallback to remote URI so Image component can still attempt direct render
      return url;
    }
  }

  /**
   * Silently warms `thumb` variants in bounded batches so all 283 breeds
   * render thumbnails immediately offline even for rows not yet scrolled into view.
   */
  public async prefetchThumbnails(
    urls: readonly string[],
    options?: PrefetchOptions
  ): Promise<number> {
    const uniqueUrls = Array.from(new Set(urls.filter((u) => u.length > 0)));
    if (uniqueUrls.length === 0) return 0;

    const concurrency = Math.max(1, options?.concurrency ?? 6);
    let cachedCount = 0;

    for (let idx = 0; idx < uniqueUrls.length; idx += concurrency) {
      if (options?.isOffline?.()) {
        break;
      }
      const batch = uniqueUrls.slice(idx, idx + concurrency);
      await Promise.allSettled(
        batch.map(async (url) => {
          if (Platform.OS === 'web') {
            await this.cacheWebImage(url);
            cachedCount += 1;
            return;
          }
          const resolved = await this.resolveImageUri(url, 'thumb', Date.now(), {
            offline: options?.isOffline?.(),
          });
          if (resolved) {
            cachedCount += 1;
          }
        })
      );
    }

    return cachedCount;
  }

  /**
   * Prefetches all `thumb` and `medium` variants of a breed's gallery in the
   * background when a Detail screen opens while online so the Gallery tab
   * works seamlessly even if connectivity drops immediately afterwards.
   */
  public async prefetchBreedGallery(
    images: readonly BreedImage[],
    options?: PrefetchOptions
  ): Promise<number> {
    if (images.length === 0) return 0;

    const thumbUrls: string[] = [];
    const mediumUrls: string[] = [];
    for (const img of images) {
      const t = getVariantUrl(img, 'thumb');
      const m = getVariantUrl(img, 'medium');
      if (t) thumbUrls.push(t);
      if (m) mediumUrls.push(m);
    }

    const thumbCached = await this.prefetchThumbnails(thumbUrls, {
      concurrency: options?.concurrency ?? 6,
      isOffline: options?.isOffline,
    });

    const uniqueMediums = Array.from(new Set(mediumUrls.filter((u) => u.length > 0)));
    const concurrency = Math.max(1, Math.min(4, options?.concurrency ?? 4));
    let mediumCached = 0;

    for (let idx = 0; idx < uniqueMediums.length; idx += concurrency) {
      if (options?.isOffline?.()) {
        break;
      }
      const batch = uniqueMediums.slice(idx, idx + concurrency);
      await Promise.allSettled(
        batch.map(async (url) => {
          if (Platform.OS === 'web') {
            await this.cacheWebImage(url);
            mediumCached += 1;
            return;
          }
          const resolved = await this.resolveImageUri(url, 'medium', Date.now(), {
            offline: options?.isOffline?.(),
          });
          if (resolved) {
            mediumCached += 1;
          }
        })
      );
    }

    return thumbCached + mediumCached;
  }

  public async enforceSizeBudget(): Promise<number> {
    const repo = this.repoProvider();
    const entries = await repo.listCachedImagesLRU();
    let totalBytes = entries.reduce((sum, e) => sum + e.byteSize, 0);
    if (totalBytes <= this.maxBytes) {
      return 0;
    }

    // Evict larger variants first when equally stale, preserving thumbnails longer
    const prioritized = [...entries].sort((a, b) => {
      const variantDiff = EVICTION_PRIORITY[a.variant] - EVICTION_PRIORITY[b.variant];
      if (variantDiff !== 0) return variantDiff;
      return a.lastAccessedAt - b.lastAccessedAt;
    });

    let evictedCount = 0;
    for (const entry of prioritized) {
      if (totalBytes <= this.maxBytes) break;
      this.memoryIndex.delete(entry.cacheKey);
      await this.fs.deleteFile(entry.localUri);
      await repo.deleteCachedImage(entry.cacheKey);
      totalBytes -= entry.byteSize;
      evictedCount += 1;
    }
    this.totalCachedBytes = Math.max(0, totalBytes);

    return evictedCount;
  }

  public async getStats(): Promise<ImageCacheStats> {
    const repo = this.repoProvider();
    const entries = await repo.listCachedImagesLRU();
    const totalBytes = entries.reduce((sum, e) => sum + e.byteSize, 0);
    return {
      totalBytes,
      entryCount: entries.length,
      maxBytes: this.maxBytes,
    };
  }

  public async clear(): Promise<void> {
    const repo = this.repoProvider();
    this.memoryIndex.clear();
    this.totalCachedBytes = 0;
    await this.fs.clearCacheDir();
    await repo.clearCachedImages();
  }
}

export const imageCacheManager = new ImageCacheManager();
