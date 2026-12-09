import type { BreedListSummary, CoatFilterOption, FivePointTraitKey, SizeBand } from './breed';

export type TraitFilterKey = Extract<
  FivePointTraitKey,
  | 'goodWithChildren'
  | 'goodWithDogs'
  | 'goodWithStrangers'
  | 'apartmentFriendly'
  | 'trainability'
>;

export type HypoallergenicFilter = 'any' | 'yes' | 'no';

export type BreedSortOrder = 'asc' | 'desc';

export interface FilterState {
  readonly searchQuery: string;
  readonly groupIds: readonly string[];
  readonly sizeBands: readonly SizeBand[];
  readonly coatOptions: readonly CoatFilterOption[];
  readonly hypoallergenic: HypoallergenicFilter;
  readonly sortOrder: BreedSortOrder;
  readonly traitThresholds: Partial<Record<TraitFilterKey, number>>;
}

export const INITIAL_FILTER_STATE: FilterState = {
  searchQuery: '',
  groupIds: [],
  sizeBands: [],
  coatOptions: [],
  hypoallergenic: 'any',
  sortOrder: 'asc',
  traitThresholds: {},
};

export type BreedSectionListItem =
  | {
      readonly type: 'header';
      readonly id: string;
      readonly groupId: string;
      readonly title: string;
      readonly count: number;
    }
  | {
      readonly type: 'breed';
      readonly id: string;
      readonly summary: BreedListSummary;
      readonly matchedAlias: string | null;
    };

export interface FilteredSectionResult {
  readonly items: readonly BreedSectionListItem[];
  readonly stickyHeaderIndices: readonly number[];
  readonly matchingCount: number;
  readonly totalCount: number;
}
