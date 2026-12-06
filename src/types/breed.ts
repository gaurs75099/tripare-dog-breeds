export type SizeBand = 'small' | 'medium' | 'large' | 'giant';

export type CoatFilterOption = 'short' | 'medium' | 'long' | 'wire';

export interface NumericRange {
  readonly min: number;
  readonly max: number;
}

export interface BreedOrigin {
  readonly era: string | null;
  readonly region: string | null;
  readonly country: string | null;
}

export interface BreedCoat {
  readonly type: string | null;
  readonly length: string | null;
  readonly colors: readonly string[];
}

export type FivePointTraitKey =
  | 'energy'
  | 'barking'
  | 'drooling'
  | 'grooming'
  | 'shedding'
  | 'trainability'
  | 'goodWithDogs'
  | 'apartmentFriendly'
  | 'goodWithChildren'
  | 'goodWithStrangers';

export interface BreedTraits {
  readonly energy: number;
  readonly barking: number;
  readonly drooling: number;
  readonly grooming: number;
  readonly shedding: number;
  readonly trainability: number;
  readonly goodWithDogs: number;
  readonly exerciseMinutes: number;
  readonly apartmentFriendly: number;
  readonly goodWithChildren: number;
  readonly goodWithStrangers: number;
  readonly temperament: readonly string[];
}

export interface BreedSource {
  readonly url: string;
  readonly title: string;
}

export interface ImageAttribution {
  readonly author: string | null;
  readonly license: string | null;
  readonly licenseUrl: string | null;
  readonly source: string | null;
  readonly sourceUrl: string | null;
}

export interface BreedImage {
  readonly id: string;
  readonly url: string;
  readonly thumb: string | null;
  readonly medium: string | null;
  readonly large: string | null;
  readonly attribution: ImageAttribution;
}

export interface BreedGroup {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly breedCount: number;
}

export interface Breed {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly hypoallergenic: boolean;
  readonly life: NumericRange | null;
  readonly maleWeight: NumericRange | null;
  readonly femaleWeight: NumericRange | null;
  readonly maleHeight: NumericRange | null;
  readonly femaleHeight: NumericRange | null;
  readonly origin: BreedOrigin;
  readonly coat: BreedCoat;
  readonly traits: BreedTraits;
  readonly otherNames: readonly string[];
  readonly recognizedBy: readonly string[];
  readonly sources: readonly BreedSource[];
  readonly images: readonly BreedImage[];
  readonly groupId: string | null;
  readonly sizeBand: SizeBand;
  readonly searchIndex: string;
  readonly updatedAt: number;
}

/**
 * Lightweight projection kept in fast memory for 60fps virtualized list rendering.
 * Avoids passing large nested descriptions/sources/galleries through row diffing.
 */
export interface BreedListSummary {
  readonly id: string;
  readonly name: string;
  readonly groupId: string | null;
  readonly sizeBand: SizeBand;
  readonly coatLength: string | null;
  readonly coatType: string | null;
  readonly hypoallergenic: boolean;
  readonly lifeSpanLabel: string;
  readonly weightLabel: string;
  readonly thumbUrl: string | null;
  readonly mediumUrl: string | null;
  readonly temperamentPreview: readonly string[];
  readonly otherNames: readonly string[];
  readonly searchIndex: string;
  readonly traits: {
    readonly goodWithChildren: number;
    readonly goodWithDogs: number;
    readonly goodWithStrangers: number;
    readonly apartmentFriendly: number;
    readonly trainability: number;
    readonly energy: number;
  };
}

export interface PaginationMeta {
  readonly current: number;
  readonly next: number | null;
  readonly last: number;
  readonly records: number;
}

export interface SyncMetadata {
  readonly lastSyncedAt: number | null;
  readonly totalRecords: number;
  readonly isPartial: boolean;
  readonly failedPages: readonly number[];
  readonly lastError: string | null;
}

export type SyncLifecycleStatus =
  | 'idle'
  | 'hydrating'
  | 'syncing'
  | 'synced'
  | 'partial'
  | 'error';
