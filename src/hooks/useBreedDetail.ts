import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { refreshSingleBreed } from '../services/syncOrchestrator';
import { useBreedStore } from '../store/useBreedStore';
import type { Breed } from '../types/breed';

export interface UseBreedDetailResult {
  readonly breed: Breed | null;
  readonly groupName: string;
  readonly isRefreshing: boolean;
  readonly refreshError: string | null;
  readonly refetchDetail: () => void;
}

export function useBreedDetail(breedId: string): UseBreedDetailResult {
  const breed = useBreedStore((s) => s.breedsById[breedId] ?? null);
  const groupId = breed?.groupId ?? null;
  const groupName = useBreedStore(
    (s) => (groupId ? s.groupsById[groupId]?.name : undefined) ?? 'Other Breeds'
  );
  const isOffline = useBreedStore((s) => s.isOffline);
  const upsertSingleBreed = useBreedStore((s) => s.upsertSingleBreed);

  const query = useQuery({
    queryKey: ['breed-detail', breedId],
    queryFn: async () => {
      const fresh = await refreshSingleBreed(breedId);
      upsertSingleBreed(fresh);
      return fresh;
    },
    initialData: breed ?? undefined,
    initialDataUpdatedAt: breed?.updatedAt,
    enabled: !isOffline,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const refreshError =
    query.isError && query.error instanceof Error
      ? query.error.message
      : query.isError
        ? 'Could not refresh latest breed details.'
        : null;

  const refetchDetail = useCallback(() => {
    if (!useBreedStore.getState().isOffline) {
      void query.refetch();
    }
  }, [query]);

  return {
    breed,
    groupName,
    isRefreshing: query.isFetching,
    refreshError,
    refetchDetail,
  };
}
