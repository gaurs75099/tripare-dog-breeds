import { fetchAllBreedsPaginated, fetchBreedById, fetchGroups } from '../api/dogApi';
import { ENV } from '../config/env';
import { getBreedRepository, type IBreedRepository } from '../db/breedRepository';
import type { Breed, BreedGroup, SyncMetadata } from '../types/breed';

export interface SyncCallbacks {
  readonly onProgress?: (fetchedPages: number, totalPages: number, breedsSoFar: number) => void;
  readonly onPartialBreeds?: (breeds: readonly Breed[]) => void;
}

export interface FullSyncOutcome {
  readonly groups: readonly BreedGroup[];
  readonly breeds: readonly Breed[];
  readonly metadata: SyncMetadata;
}

export function isSyncStale(lastSyncedAt: number | null, now = Date.now()): boolean {
  if (lastSyncedAt === null) return true;
  const staleMs = ENV.syncStaleMinutes * 60 * 1000;
  return now - lastSyncedAt >= staleMs;
}

export async function runFullBreedSync(
  options?: {
    readonly repository?: IBreedRepository;
    readonly signal?: AbortSignal;
    readonly callbacks?: SyncCallbacks;
  }
): Promise<FullSyncOutcome> {
  const repo = options?.repository ?? getBreedRepository();
  await repo.init();

  const [groupsResult, breedsResult] = await Promise.allSettled([
    fetchGroups({ signal: options?.signal }),
    fetchAllBreedsPaginated({
      signal: options?.signal,
      onPageFetched: (page, progress) => {
        options?.callbacks?.onPartialBreeds?.(page.breeds);
        options?.callbacks?.onProgress?.(
          progress.fetchedPages,
          progress.totalPages,
          progress.breedsSoFar
        );
      },
    }),
  ]);

  let groups: readonly BreedGroup[] = [];
  if (groupsResult.status === 'fulfilled') {
    groups = groupsResult.value;
    await repo.upsertGroups(groups);
  } else {
    groups = await repo.getAllGroups();
  }

  if (breedsResult.status === 'rejected') {
    const cachedBreeds = await repo.getAllBreeds();
    const prevMeta = await repo.getSyncMetadata();
    const errorMsg =
      breedsResult.reason instanceof Error
        ? breedsResult.reason.message
        : 'Unable to sync breeds from server.';
    const errorMeta: SyncMetadata = {
      lastSyncedAt: prevMeta.lastSyncedAt,
      totalRecords: cachedBreeds.length,
      isPartial: cachedBreeds.length > 0,
      failedPages: prevMeta.failedPages,
      lastError: errorMsg,
    };
    await repo.setSyncMetadata(errorMeta);
    throw breedsResult.reason;
  }

  const fetched = breedsResult.value;
  if (fetched.breeds.length > 0) {
    await repo.upsertBreeds(fetched.breeds);
  }

  // Re-read full merged dataset from local persistence so partial syncs retain cached breeds
  const mergedBreeds = await repo.getAllBreeds();
  const groupError =
    groupsResult.status === 'rejected'
      ? groupsResult.reason instanceof Error
        ? groupsResult.reason.message
        : 'Failed to refresh breed groups.'
      : null;

  const partialError = fetched.isPartial
    ? `Loaded ${fetched.breeds.length} breeds; pages ${fetched.failedPages.join(', ')} failed to sync.`
    : groupError;

  const metadata: SyncMetadata = {
    lastSyncedAt: Date.now(),
    totalRecords: mergedBreeds.length,
    isPartial: fetched.isPartial || groupsResult.status === 'rejected',
    failedPages: fetched.failedPages,
    lastError: partialError,
  };

  await repo.setSyncMetadata(metadata);

  return {
    groups,
    breeds: mergedBreeds,
    metadata,
  };
}

export async function refreshSingleBreed(
  breedId: string,
  repository?: IBreedRepository
): Promise<Breed> {
  const repo = repository ?? getBreedRepository();
  const fresh = await fetchBreedById(breedId);
  await repo.upsertSingleBreed(fresh);
  return fresh;
}
