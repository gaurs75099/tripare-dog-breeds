import { Platform } from 'react-native';
import { MemoryBreedRepository } from '../db/breedRepository';
import {
  getVariantUrl,
  ImageCacheManager,
  type ImageCacheFileAdapter,
} from '../services/imageCache';
import type { BreedImage } from '../types/breed';

class FakeFsAdapter implements ImageCacheFileAdapter {
  public readonly files = new Map<string, number>();

  public async ensureCacheDir(): Promise<void> {}

  public async fileExists(localUri: string): Promise<boolean> {
    return this.files.has(localUri);
  }

  public async downloadToCache(
    url: string,
    cacheKey: string
  ): Promise<{ localUri: string; byteSize: number }> {
    const localUri = `file:///mock/${cacheKey}.img`;
    const byteSize = url.includes('large') ? 600 : url.includes('medium') ? 300 : 150;
    this.files.set(localUri, byteSize);
    return { localUri, byteSize };
  }

  public async deleteFile(localUri: string): Promise<void> {
    this.files.delete(localUri);
  }

  public async clearCacheDir(): Promise<void> {
    this.files.clear();
  }
}

describe('ImageCacheManager & variant fallback', () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalPlatform, configurable: true });
  });

  it('selects optimal variant URLs with safe fallbacks', () => {
    const img: BreedImage = {
      id: '1',
      url: 'https://img/orig',
      thumb: 'https://img/thumb',
      medium: null,
      large: 'https://img/large',
      attribution: {
        author: null,
        license: null,
        licenseUrl: null,
        source: null,
        sourceUrl: null,
      },
    };
    expect(getVariantUrl(img, 'thumb')).toBe('https://img/thumb');
    expect(getVariantUrl(img, 'medium')).toBe('https://img/large');
    expect(getVariantUrl(img, 'large')).toBe('https://img/large');
  });

  it('enforces size budget by evicting large/medium variants before thumbnails', async () => {
    const repo = new MemoryBreedRepository(false);
    const fs = new FakeFsAdapter();
    const manager = new ImageCacheManager({
      maxBytes: 500,
      repoProvider: () => repo,
      fileAdapter: fs,
    });

    await manager.resolveImageUri('https://cdn/thumb1', 'thumb', 100);
    await manager.resolveImageUri('https://cdn/thumb2', 'thumb', 101);
    // 150 + 150 = 300 bytes <= 500
    expect((await manager.getStats()).entryCount).toBe(2);

    // Adding a 600-byte large image triggers eviction of large/older entries until <= 500
    await manager.resolveImageUri('https://cdn/large1', 'large', 102);
    const stats = await manager.getStats();
    expect(stats.totalBytes).toBeLessThanOrEqual(500);
    // Both thumbnails should remain preserved because large variant had higher eviction priority
    expect(stats.entryCount).toBe(2);
  });

  it('hydrates memory index for sync lookup and avoids downloads when offline', async () => {
    const repo = new MemoryBreedRepository(false);
    const fs = new FakeFsAdapter();
    const manager = new ImageCacheManager({
      maxBytes: 2000,
      repoProvider: () => repo,
      fileAdapter: fs,
    });

    await manager.prefetchThumbnails(['https://cdn/t1', 'https://cdn/t2']);
    expect(manager.getCachedUriSync('https://cdn/t1', 'thumb')).toContain('file:///mock/');

    // Uncached medium image should return null when offline instead of hitting network
    const offlineMissing = await manager.resolveImageUri('https://cdn/uncached-med', 'medium', 200, {
      offline: true,
    });
    expect(offlineMissing).toBeNull();

    // Fresh manager instance should hydrate sync cache from repository
    const manager2 = new ImageCacheManager({
      maxBytes: 2000,
      repoProvider: () => repo,
      fileAdapter: fs,
    });
    expect(manager2.getCachedUriSync('https://cdn/t1', 'thumb')).toBeNull();
    await manager2.hydrateMemoryIndex();
    expect(manager2.getCachedUriSync('https://cdn/t1', 'thumb')).toContain('file:///mock/');
  });

  it('prefetches all gallery thumb and medium variants for offline detail viewing', async () => {
    const repo = new MemoryBreedRepository(false);
    const fs = new FakeFsAdapter();
    const manager = new ImageCacheManager({
      maxBytes: 5000,
      repoProvider: () => repo,
      fileAdapter: fs,
    });

    const gallery: BreedImage[] = [
      {
        id: 'g1',
        url: 'https://cdn/orig1',
        thumb: 'https://cdn/thumb1',
        medium: 'https://cdn/medium1',
        large: 'https://cdn/large1',
        attribution: { author: null, license: null, licenseUrl: null, source: null, sourceUrl: null },
      },
      {
        id: 'g2',
        url: 'https://cdn/orig2',
        thumb: 'https://cdn/thumb2',
        medium: 'https://cdn/medium2',
        large: 'https://cdn/large2',
        attribution: { author: null, license: null, licenseUrl: null, source: null, sourceUrl: null },
      },
    ];

    const count = await manager.prefetchBreedGallery(gallery);
    expect(count).toBe(4);
    expect(manager.getCachedUriSync('https://cdn/thumb2', 'thumb')).toContain('file:///mock/');
    expect(manager.getCachedUriSync('https://cdn/medium2', 'medium')).toContain('file:///mock/');
    expect(manager.countCachedGalleryImages(gallery)).toBe(2);

    // Fast-path check: resolveImageUri returns cached path without querying repo.getCachedImage
    const spyGetCached = jest.spyOn(repo, 'getCachedImage');
    const hit = await manager.resolveImageUri('https://cdn/thumb1', 'thumb');
    expect(hit).toContain('file:///mock/');
    expect(spyGetCached).not.toHaveBeenCalled();
    spyGetCached.mockRestore();
  });
});
