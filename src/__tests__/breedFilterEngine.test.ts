import { buildGroupedBreedList, countActiveFilters } from '../services/breedFilterEngine';
import type { BreedGroup, BreedListSummary } from '../types/breed';
import { INITIAL_FILTER_STATE, type FilterState } from '../types/filter';

const GROUPS: Record<string, BreedGroup> = {
  herding: { id: 'herding', name: 'Herding Group', description: null, breedCount: 2 },
  terrier: { id: 'terrier', name: 'Terrier Group', description: null, breedCount: 1 },
  toy: { id: 'toy', name: 'Toy Group', description: null, breedCount: 1 },
};

const SUMMARIES: readonly BreedListSummary[] = [
  {
    id: '1',
    name: 'Affenpinscher',
    groupId: 'toy',
    sizeBand: 'small',
    coatLength: 'short',
    coatType: 'wire',
    hypoallergenic: true,
    lifeSpanLabel: '14–16 yrs',
    weightLabel: '4–6 kg',
    thumbUrl: null,
    mediumUrl: null,
    temperamentPreview: ['confident', 'curious'],
    otherNames: ['Monkey Terrier'],
    searchIndex: 'affenpinscher monkey terrier',
    traits: {
      goodWithChildren: 3,
      goodWithDogs: 3,
      goodWithStrangers: 2,
      apartmentFriendly: 5,
      trainability: 3,
      energy: 3,
    },
  },
  {
    id: '2',
    name: 'Border Collie',
    groupId: 'herding',
    sizeBand: 'medium',
    coatLength: 'medium',
    coatType: 'double',
    hypoallergenic: false,
    lifeSpanLabel: '12–15 yrs',
    weightLabel: '14–20 kg',
    thumbUrl: null,
    mediumUrl: null,
    temperamentPreview: ['energetic', 'intelligent'],
    otherNames: [],
    searchIndex: 'border collie',
    traits: {
      goodWithChildren: 4,
      goodWithDogs: 4,
      goodWithStrangers: 3,
      apartmentFriendly: 2,
      trainability: 5,
      energy: 5,
    },
  },
  {
    id: '3',
    name: 'Airedale Terrier',
    groupId: 'terrier',
    sizeBand: 'medium',
    coatLength: 'medium',
    coatType: 'wire',
    hypoallergenic: true,
    lifeSpanLabel: '11–14 yrs',
    weightLabel: '20–30 kg',
    thumbUrl: null,
    mediumUrl: null,
    temperamentPreview: ['friendly', 'courageous'],
    otherNames: ['King of Terriers'],
    searchIndex: 'airedale terrier king of terriers',
    traits: {
      goodWithChildren: 4,
      goodWithDogs: 3,
      goodWithStrangers: 3,
      apartmentFriendly: 2,
      trainability: 4,
      energy: 4,
    },
  },
  {
    id: '4',
    name: 'Australian Shepherd',
    groupId: 'herding',
    sizeBand: 'medium',
    coatLength: 'long',
    coatType: 'double',
    hypoallergenic: false,
    lifeSpanLabel: '12–15 yrs',
    weightLabel: '18–29 kg',
    thumbUrl: null,
    mediumUrl: null,
    temperamentPreview: ['smart', 'work-oriented'],
    otherNames: ['Aussie'],
    searchIndex: 'australian shepherd aussie',
    traits: {
      goodWithChildren: 5,
      goodWithDogs: 4,
      goodWithStrangers: 3,
      apartmentFriendly: 1,
      trainability: 5,
      energy: 5,
    },
  },
];

describe('breedFilterEngine', () => {
  it('groups breeds alphabetically with sticky header indices', () => {
    const res = buildGroupedBreedList(SUMMARIES, GROUPS, INITIAL_FILTER_STATE);
    expect(res.matchingCount).toBe(4);
    expect(res.items.map((i) => i.id)).toEqual([
      'header:herding',
      '4',
      '2',
      'header:terrier',
      '3',
      'header:toy',
      '1',
    ]);
    expect(res.stickyHeaderIndices).toEqual([0, 3, 5]);
  });

  it('matches search queries against other_names and surfaces matchedAlias', () => {
    const filters: FilterState = { ...INITIAL_FILTER_STATE, searchQuery: 'monkey' };
    const res = buildGroupedBreedList(SUMMARIES, GROUPS, filters);
    expect(res.matchingCount).toBe(1);
    const breedItem = res.items[1];
    expect(breedItem?.type).toBe('breed');
    if (breedItem?.type === 'breed') {
      expect(breedItem.summary.name).toBe('Affenpinscher');
      expect(breedItem.matchedAlias).toBe('Monkey Terrier');
    }
  });

  it('filters wire coats accurately using coat.type even when coat.length is short/medium', () => {
    const filters: FilterState = { ...INITIAL_FILTER_STATE, coatOptions: ['wire'] };
    const res = buildGroupedBreedList(SUMMARIES, GROUPS, filters);
    expect(res.matchingCount).toBe(2);
    const names = res.items
      .filter((i) => i.type === 'breed')
      .map((i) => (i.type === 'breed' ? i.summary.name : ''));
    expect(names).toEqual(['Airedale Terrier', 'Affenpinscher']);
  });

  it('combines group, size band, hypoallergenic, and trait threshold filters', () => {
    const filters: FilterState = {
      searchQuery: '',
      groupIds: ['herding'],
      sizeBands: ['medium'],
      coatOptions: ['long'],
      hypoallergenic: 'no',
      sortOrder: 'asc',
      traitThresholds: { goodWithChildren: 5, trainability: 5 },
    };
    const res = buildGroupedBreedList(SUMMARIES, GROUPS, filters);
    expect(res.matchingCount).toBe(1);
    expect(res.items[1]?.id).toBe('4');
    expect(countActiveFilters(filters)).toBe(6);
  });

  it('sorts groups and breeds Z-A when sortOrder is desc', () => {
    const filters: FilterState = { ...INITIAL_FILTER_STATE, sortOrder: 'desc' };
    const res = buildGroupedBreedList(SUMMARIES, GROUPS, filters);
    expect(res.items.map((i) => i.id)).toEqual([
      'header:toy',
      '1',
      'header:terrier',
      '3',
      'header:herding',
      '2',
      '4',
    ]);
    expect(res.stickyHeaderIndices).toEqual([0, 2, 4]);
    expect(countActiveFilters(filters)).toBe(1);
  });
});
