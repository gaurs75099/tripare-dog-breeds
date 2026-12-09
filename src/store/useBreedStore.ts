import { create } from 'zustand';
import { toBreedListSummary } from '../api/guards';
import type {
  Breed,
  BreedGroup,
  BreedListSummary,
  CoatFilterOption,
  SizeBand,
  SyncLifecycleStatus,
  SyncMetadata,
} from '../types/breed';
import {
  INITIAL_FILTER_STATE,
  type BreedSortOrder,
  type FilterState,
  type HypoallergenicFilter,
  type TraitFilterKey,
} from '../types/filter';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface SyncProgress {
  readonly fetchedPages: number;
  readonly totalPages: number;
  readonly breedsSoFar: number;
}

export interface BreedStoreState {
  readonly hydrated: boolean;
  readonly breedsById: Readonly<Record<string, Breed>>;
  readonly breedIds: readonly string[];
  readonly summariesById: Readonly<Record<string, BreedListSummary>>;
  readonly groupsById: Readonly<Record<string, BreedGroup>>;
  readonly groupIds: readonly string[];
  readonly filters: FilterState;
  readonly syncStatus: SyncLifecycleStatus;
  readonly syncMetadata: SyncMetadata;
  readonly syncProgress: SyncProgress | null;
  readonly isOffline: boolean;
  readonly bannerDismissed: boolean;
  readonly themePreference: ThemePreference;

  hydrateFromCache: (payload: {
    readonly breeds: readonly Breed[];
    readonly groups: readonly BreedGroup[];
    readonly syncMetadata: SyncMetadata;
  }) => void;
  upsertBreedsBatch: (breeds: readonly Breed[]) => void;
  upsertGroupsBatch: (groups: readonly BreedGroup[]) => void;
  upsertSingleBreed: (breed: Breed) => void;
  setSyncStatus: (status: SyncLifecycleStatus, error?: string | null) => void;
  setSyncMetadata: (meta: SyncMetadata) => void;
  setSyncProgress: (progress: SyncProgress | null) => void;
  setOffline: (offline: boolean) => void;
  dismissBanner: () => void;
  resetBannerDismissal: () => void;

  setSearchQuery: (query: string) => void;
  toggleGroupFilter: (groupId: string) => void;
  toggleSizeBandFilter: (band: SizeBand) => void;
  toggleCoatFilter: (coat: CoatFilterOption) => void;
  setHypoallergenicFilter: (value: HypoallergenicFilter) => void;
  setSortOrder: (sortOrder: BreedSortOrder) => void;
  setTraitThreshold: (key: TraitFilterKey, minScore: number | undefined) => void;
  setFilters: (filters: FilterState) => void;
  resetFilters: () => void;
  setThemePreference: (pref: ThemePreference) => void;
}

function toggleItem<T>(list: readonly T[], item: T): readonly T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function mergeBreedsIntoMaps(
  prevBreeds: Readonly<Record<string, Breed>>,
  prevSummaries: Readonly<Record<string, BreedListSummary>>,
  incoming: readonly Breed[]
): {
  breedsById: Readonly<Record<string, Breed>>;
  summariesById: Readonly<Record<string, BreedListSummary>>;
  breedIds: readonly string[];
} {
  const nextBreeds: Record<string, Breed> = { ...prevBreeds };
  const nextSummaries: Record<string, BreedListSummary> = { ...prevSummaries };

  for (const breed of incoming) {
    nextBreeds[breed.id] = breed;
    nextSummaries[breed.id] = toBreedListSummary(breed);
  }

  const breedIds = Object.values(nextSummaries)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => s.id);

  return { breedsById: nextBreeds, summariesById: nextSummaries, breedIds };
}

function mergeGroupsIntoMaps(
  prevGroups: Readonly<Record<string, BreedGroup>>,
  incoming: readonly BreedGroup[]
): {
  groupsById: Readonly<Record<string, BreedGroup>>;
  groupIds: readonly string[];
} {
  const nextGroups: Record<string, BreedGroup> = { ...prevGroups };
  for (const group of incoming) {
    nextGroups[group.id] = group;
  }
  const groupIds = Object.values(nextGroups)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => g.id);
  return { groupsById: nextGroups, groupIds };
}

export const useBreedStore = create<BreedStoreState>((set) => ({
  hydrated: false,
  breedsById: {},
  breedIds: [],
  summariesById: {},
  groupsById: {},
  groupIds: [],
  filters: INITIAL_FILTER_STATE,
  syncStatus: 'idle',
  syncMetadata: {
    lastSyncedAt: null,
    totalRecords: 0,
    isPartial: false,
    failedPages: [],
    lastError: null,
  },
  syncProgress: null,
  isOffline: false,
  bannerDismissed: false,
  themePreference: 'system',

  hydrateFromCache: ({ breeds, groups, syncMetadata }) =>
    set(() => {
      const mergedBreeds = mergeBreedsIntoMaps({}, {}, breeds);
      const mergedGroups = mergeGroupsIntoMaps({}, groups);
      return {
        hydrated: true,
        breedsById: mergedBreeds.breedsById,
        summariesById: mergedBreeds.summariesById,
        breedIds: mergedBreeds.breedIds,
        groupsById: mergedGroups.groupsById,
        groupIds: mergedGroups.groupIds,
        syncMetadata,
        syncStatus:
          breeds.length > 0
            ? syncMetadata.isPartial
              ? 'partial'
              : 'synced'
            : 'idle',
      };
    }),

  upsertBreedsBatch: (breeds) =>
    set((state) => {
      if (breeds.length === 0) return state;
      const merged = mergeBreedsIntoMaps(state.breedsById, state.summariesById, breeds);
      return {
        breedsById: merged.breedsById,
        summariesById: merged.summariesById,
        breedIds: merged.breedIds,
      };
    }),

  upsertGroupsBatch: (groups) =>
    set((state) => {
      if (groups.length === 0) return state;
      const merged = mergeGroupsIntoMaps(state.groupsById, groups);
      return {
        groupsById: merged.groupsById,
        groupIds: merged.groupIds,
      };
    }),

  upsertSingleBreed: (breed) =>
    set((state) => {
      const existing = state.breedsById[breed.id];
      if (existing && existing.name === breed.name) {
        const nextBreedsById = { ...state.breedsById, [breed.id]: breed };
        const nextSummary = toBreedListSummary(breed);
        const prevSummary = state.summariesById[breed.id];
        const summaryUnchanged =
          prevSummary !== undefined &&
          prevSummary.thumbUrl === nextSummary.thumbUrl &&
          prevSummary.mediumUrl === nextSummary.mediumUrl &&
          prevSummary.hypoallergenic === nextSummary.hypoallergenic &&
          prevSummary.lifeSpanLabel === nextSummary.lifeSpanLabel &&
          prevSummary.groupId === nextSummary.groupId;

        return {
          breedsById: nextBreedsById,
          summariesById: summaryUnchanged
            ? state.summariesById
            : { ...state.summariesById, [breed.id]: nextSummary },
        };
      }

      const merged = mergeBreedsIntoMaps(state.breedsById, state.summariesById, [breed]);
      return {
        breedsById: merged.breedsById,
        summariesById: merged.summariesById,
        breedIds: merged.breedIds,
      };
    }),

  setSyncStatus: (syncStatus, error) =>
    set((state) => ({
      syncStatus,
      syncMetadata:
        error !== undefined
          ? { ...state.syncMetadata, lastError: error }
          : state.syncMetadata,
    })),

  setSyncMetadata: (syncMetadata) => set({ syncMetadata }),

  setSyncProgress: (syncProgress) => set({ syncProgress }),

  setOffline: (isOffline) =>
    set((state) => ({
      isOffline,
      // Re-surface banner automatically when connectivity status changes
      bannerDismissed: state.isOffline !== isOffline ? false : state.bannerDismissed,
    })),

  dismissBanner: () => set({ bannerDismissed: true }),

  resetBannerDismissal: () => set({ bannerDismissed: false }),

  setSearchQuery: (searchQuery) =>
    set((state) => ({ filters: { ...state.filters, searchQuery } })),

  toggleGroupFilter: (groupId) =>
    set((state) => ({
      filters: {
        ...state.filters,
        groupIds: toggleItem(state.filters.groupIds, groupId),
      },
    })),

  toggleSizeBandFilter: (band) =>
    set((state) => ({
      filters: {
        ...state.filters,
        sizeBands: toggleItem(state.filters.sizeBands, band),
      },
    })),

  toggleCoatFilter: (coat) =>
    set((state) => ({
      filters: {
        ...state.filters,
        coatOptions: toggleItem(state.filters.coatOptions, coat),
      },
    })),

  setHypoallergenicFilter: (hypoallergenic) =>
    set((state) => ({
      filters: { ...state.filters, hypoallergenic },
    })),

  setSortOrder: (sortOrder) =>
    set((state) => ({
      filters: { ...state.filters, sortOrder },
    })),

  setTraitThreshold: (key, minScore) =>
    set((state) => {
      const next = { ...state.filters.traitThresholds };
      if (minScore === undefined || minScore <= 1) {
        delete next[key];
      } else {
        next[key] = minScore;
      }
      return { filters: { ...state.filters, traitThresholds: next } };
    }),

  setFilters: (filters) => set({ filters }),

  resetFilters: () => set({ filters: INITIAL_FILTER_STATE }),

  setThemePreference: (themePreference) => set({ themePreference }),
}));
