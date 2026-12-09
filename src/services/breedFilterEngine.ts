import type { BreedGroup, BreedListSummary, CoatFilterOption } from '../types/breed';
import type {
  BreedSectionListItem,
  FilteredSectionResult,
  FilterState,
  TraitFilterKey,
} from '../types/filter';

const TRAIT_FILTER_KEYS: readonly TraitFilterKey[] = [
  'goodWithChildren',
  'goodWithDogs',
  'goodWithStrangers',
  'apartmentFriendly',
  'trainability',
];

function matchesCoatFilter(
  summary: BreedListSummary,
  coatOptions: readonly CoatFilterOption[]
): boolean {
  if (coatOptions.length === 0) return true;
  const length = summary.coatLength?.toLowerCase() ?? '';
  const type = summary.coatType?.toLowerCase() ?? '';

  return coatOptions.some((option) => {
    if (option === 'wire') {
      // Dog API places "wire" under coat.type while coat.length is short/medium
      return type === 'wire' || length === 'wire';
    }
    return length === option;
  });
}

function findMatchedAlias(
  summary: BreedListSummary,
  normalizedQuery: string
): string | null {
  if (!normalizedQuery) return null;
  if (summary.name.toLowerCase().includes(normalizedQuery)) {
    return null;
  }
  for (const alias of summary.otherNames) {
    if (alias.toLowerCase().includes(normalizedQuery)) {
      return alias;
    }
  }
  return null;
}

export function matchesBreedFilters(
  summary: BreedListSummary,
  filters: FilterState
): { readonly matched: boolean; readonly matchedAlias: string | null } {
  const query = filters.searchQuery.trim().toLowerCase();
  if (query.length > 0 && !summary.searchIndex.includes(query)) {
    return { matched: false, matchedAlias: null };
  }

  if (filters.groupIds.length > 0) {
    if (!summary.groupId || !filters.groupIds.includes(summary.groupId)) {
      return { matched: false, matchedAlias: null };
    }
  }

  if (filters.sizeBands.length > 0 && !filters.sizeBands.includes(summary.sizeBand)) {
    return { matched: false, matchedAlias: null };
  }

  if (!matchesCoatFilter(summary, filters.coatOptions)) {
    return { matched: false, matchedAlias: null };
  }

  if (filters.hypoallergenic === 'yes' && !summary.hypoallergenic) {
    return { matched: false, matchedAlias: null };
  }
  if (filters.hypoallergenic === 'no' && summary.hypoallergenic) {
    return { matched: false, matchedAlias: null };
  }

  for (const key of TRAIT_FILTER_KEYS) {
    const threshold = filters.traitThresholds[key];
    if (threshold !== undefined && threshold > 1 && summary.traits[key] < threshold) {
      return { matched: false, matchedAlias: null };
    }
  }

  return {
    matched: true,
    matchedAlias: findMatchedAlias(summary, query),
  };
}

export function buildGroupedBreedList(
  summaries: readonly BreedListSummary[],
  groupsById: Readonly<Record<string, BreedGroup>>,
  filters: FilterState
): FilteredSectionResult {
  const buckets = new Map<
    string,
    {
      title: string;
      rows: Array<{ summary: BreedListSummary; matchedAlias: string | null }>;
    }
  >();

  let matchingCount = 0;

  for (const summary of summaries) {
    const check = matchesBreedFilters(summary, filters);
    if (!check.matched) continue;

    matchingCount += 1;
    const groupId = summary.groupId ?? 'ungrouped';
    const groupTitle =
      summary.groupId && groupsById[summary.groupId]
        ? groupsById[summary.groupId]!.name
        : 'Other Breeds';

    let bucket = buckets.get(groupId);
    if (!bucket) {
      bucket = { title: groupTitle, rows: [] };
      buckets.set(groupId, bucket);
    }
    if (!bucket) {
      bucket = { title: groupTitle, rows: [] };
      buckets.set(groupId, bucket);
    }
    bucket.rows.push({
      summary,
      matchedAlias: check.matchedAlias,
    });
  }

  const sortDir = filters.sortOrder === 'desc' ? -1 : 1;

  const sortedGroupEntries = Array.from(buckets.entries()).sort(([, a], [, b]) =>
    a.title < b.title ? -sortDir : a.title > b.title ? sortDir : 0
  );

  const items: BreedSectionListItem[] = [];
  const stickyHeaderIndices: number[] = [];

  for (const [groupId, bucket] of sortedGroupEntries) {
    bucket.rows.sort((a, b) =>
      a.summary.name < b.summary.name
        ? -sortDir
        : a.summary.name > b.summary.name
          ? sortDir
          : 0
    );

    stickyHeaderIndices.push(items.length);
    items.push({
      type: 'header',
      id: `header:${groupId}`,
      groupId,
      title: bucket.title,
      count: bucket.rows.length,
    });

    for (const row of bucket.rows) {
      items.push({
        type: 'breed',
        id: row.summary.id,
        summary: row.summary,
        matchedAlias: row.matchedAlias,
      });
    }
  }

  return {
    items,
    stickyHeaderIndices,
    matchingCount,
    totalCount: summaries.length,
  };
}

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  count += filters.groupIds.length;
  count += filters.sizeBands.length;
  count += filters.coatOptions.length;
  if (filters.hypoallergenic !== 'any') count += 1;
  if (filters.sortOrder === 'desc') count += 1;
  for (const key of TRAIT_FILTER_KEYS) {
    const val = filters.traitThresholds[key];
    if (val !== undefined && val > 1) {
      count += 1;
    }
  }
  return count;
}
