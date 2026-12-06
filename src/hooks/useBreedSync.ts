import NetInfo from '@react-native-community/netinfo';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { getBreedRepository } from '../db/breedRepository';
import { imageCacheManager } from '../services/imageCache';
import { isSyncStale, runFullBreedSync } from '../services/syncOrchestrator';
import { useBreedStore } from '../store/useBreedStore';
import type { Breed } from '../types/breed';

function extractPrimaryThumbUrls(breeds: readonly Breed[]): string[] {
  const urls: string[] = [];
  for (const breed of breeds) {
    const first = breed.images[0];
    if (!first) continue;
    const url = first.thumb ?? first.medium ?? first.url;
    if (url) urls.push(url);
  }
  return urls;
}

export interface UseBreedSyncResult {
  readonly isHydrated: boolean;
  readonly isSyncing: boolean;
  readonly isOffline: boolean;
  readonly triggerSync: (force?: boolean) => Promise<void>;
}

/**
 * Coordinates local SQLite hydration, NetInfo connectivity monitoring,
 * foreground AppState stale checks, and progressive 6-page sync.
 */
export function useBreedSync(): UseBreedSyncResult {
  const hydrated = useBreedStore((s) => s.hydrated);
  const syncStatus = useBreedStore((s) => s.syncStatus);
  const isOffline = useBreedStore((s) => s.isOffline);
  const syncInFlightRef = useRef(false);
  const prevOfflineRef = useRef<boolean | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const syncMutation = useMutation({
    mutationFn: async () => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const store = useBreedStore.getState();
      store.setSyncStatus('syncing', null);
      store.resetBannerDismissal();

      return runFullBreedSync({
        signal: controller.signal,
        callbacks: {
          onPartialBreeds: (breeds) => {
            useBreedStore.getState().upsertBreedsBatch(breeds);
          },
          onProgress: (fetchedPages, totalPages, breedsSoFar) => {
            useBreedStore.getState().setSyncProgress({
              fetchedPages,
              totalPages,
              breedsSoFar,
            });
          },
        },
      });
    },
    onSuccess: (outcome) => {
      const store = useBreedStore.getState();
      store.upsertGroupsBatch(outcome.groups);
      store.upsertBreedsBatch(outcome.breeds);
      store.setSyncMetadata(outcome.metadata);
      store.setSyncProgress(null);
      store.setSyncStatus(outcome.metadata.isPartial ? 'partial' : 'synced');
      if (!store.isOffline) {
        void imageCacheManager.prefetchThumbnails(
          extractPrimaryThumbUrls(outcome.breeds),
          { isOffline: () => useBreedStore.getState().isOffline }
        );
      }
    },
    onError: (err) => {
      const store = useBreedStore.getState();
      store.setSyncProgress(null);
      const message =
        err instanceof Error ? err.message : 'Network error while syncing breeds.';
      store.setSyncStatus(store.breedIds.length > 0 ? 'partial' : 'error', message);
    },
  });

  const triggerSync = useCallback(
    async (force = false) => {
      const state = useBreedStore.getState();
      if (syncInFlightRef.current) return;
      if (state.isOffline) return;
      const needsSync =
        force ||
        state.breedIds.length === 0 ||
        state.syncMetadata.isPartial ||
        isSyncStale(state.syncMetadata.lastSyncedAt);
      if (!needsSync) return;

      syncInFlightRef.current = true;
      try {
        await syncMutation.mutateAsync();
      } catch {
        // Error state is handled via onError; prevent unhandled rejection in effects/pull-to-refresh
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [syncMutation]
  );

  // 1. Hydrate immediately from SQLite/cache on startup
  useEffect(() => {
    let mounted = true;
    async function bootstrap(): Promise<void> {
      const store = useBreedStore.getState();
      if (store.hydrated) return;
      store.setSyncStatus('hydrating');
      try {
        const repo = getBreedRepository();
        await repo.init();
        const [groups, breeds, syncMetadata] = await Promise.all([
          repo.getAllGroups(),
          repo.getAllBreeds(),
          repo.getSyncMetadata(),
          imageCacheManager.hydrateMemoryIndex(),
        ]);
        if (!mounted) return;
        store.hydrateFromCache({ breeds, groups, syncMetadata });
        if (breeds.length === 0 || syncMetadata.isPartial || isSyncStale(syncMetadata.lastSyncedAt)) {
          void triggerSync(false);
        } else if (!useBreedStore.getState().isOffline) {
          void imageCacheManager.prefetchThumbnails(
            extractPrimaryThumbUrls(breeds),
            { isOffline: () => useBreedStore.getState().isOffline }
          );
        }
      } catch {
        if (!mounted) return;
        store.hydrateFromCache({
          breeds: [],
          groups: [],
          syncMetadata: {
            lastSyncedAt: null,
            totalRecords: 0,
            isPartial: false,
            failedPages: [],
            lastError: 'Local cache unavailable; syncing from network.',
          },
        });
        void triggerSync(true);
      }
    }

    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [triggerSync]);

  // 2. Monitor connectivity and auto-sync when network returns
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((netState) => {
      const offline =
        netState.isConnected === false || netState.isInternetReachable === false;
      useBreedStore.getState().setOffline(offline);

      const wasOffline = prevOfflineRef.current;
      prevOfflineRef.current = offline;

      if (wasOffline === true && !offline && useBreedStore.getState().hydrated) {
        void triggerSync(false);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [triggerSync]);

  // 3. Background sync on app foreground when cache is stale or partial
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && useBreedStore.getState().hydrated) {
        void triggerSync(false);
      }
    });
    return () => {
      subscription.remove();
    };
  }, [triggerSync]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    isHydrated: hydrated,
    isSyncing: syncStatus === 'syncing' || syncMutation.isPending,
    isOffline,
    triggerSync,
  };
}
