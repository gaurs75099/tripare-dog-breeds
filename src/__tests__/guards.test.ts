import {
  deriveSizeBand,
  parseBreedResource,
  parseBreedsPageResponse,
  parseGroupsResponse,
  parseSingleBreedResponse,
} from '../api/guards';

describe('Dog API runtime type guards & normalizers', () => {
  it('parses a valid Dog API breed resource with nested traits, coat, origin, and images', () => {
    const raw = {
      id: '036feed0-da8a-42c9-ab9a-57449b530b13',
      type: 'breed',
      attributes: {
        name: 'Affenpinscher',
        description: 'Small playful companion dog.',
        hypoallergenic: true,
        life: { min: 14, max: 16 },
        male_weight: { min: 4, max: 6 },
        female_weight: { min: 4, max: 6 },
        male_height: { min: 23, max: 29 },
        female_height: { min: 23, max: 29 },
        origin: { era: '17th century', region: 'Central Europe', country: 'Germany' },
        coat: { type: 'wire', length: 'short', colors: ['black', 'gray'] },
        traits: {
          energy: 3,
          barking: 3,
          drooling: 1,
          grooming: 3,
          shedding: 2,
          trainability: 3,
          good_with_dogs: 3,
          exercise_minutes: 30,
          apartment_friendly: 5,
          good_with_children: 3,
          good_with_strangers: 2,
          temperament: ['confident', 'curious'],
        },
        other_names: ['Monkey Terrier', 'Affen'],
        recognized_by: ['AKC', 'FCI'],
        sources: [{ url: 'https://example.com', title: 'AKC Standard' }],
        images: [
          {
            id: 'img-1',
            url: 'https://images.dogapi.dog/orig.jpg',
            thumb: 'https://images.dogapi.dog/thumb.jpg',
            medium: 'https://images.dogapi.dog/med.jpg',
            large: 'https://images.dogapi.dog/large.jpg',
            attribution: {
              author: 'Futurebreak',
              license: 'CC0',
              license_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
              source: 'wikimedia_commons',
              source_url: 'https://commons.wikimedia.org/wiki/File:Affen.jpg',
            },
          },
        ],
      },
      relationships: {
        group: { data: { id: 'f56dc4b1-ba1a-4454-8ce2-bd5d41404a0c', type: 'group' } },
      },
    };

    const parsed = parseBreedResource(raw, 1000);
    expect(parsed).not.toBeNull();
    expect(parsed?.name).toBe('Affenpinscher');
    expect(parsed?.sizeBand).toBe('small');
    expect(parsed?.coat.type).toBe('wire');
    expect(parsed?.coat.length).toBe('short');
    expect(parsed?.otherNames).toEqual(['Monkey Terrier', 'Affen']);
    expect(parsed?.searchIndex).toContain('monkey terrier');
    expect(parsed?.images[0]?.attribution.author).toBe('Futurebreak');
  });

  it('handles messy API data: empty coat {}, null attribution author/license_url, inverted ranges', () => {
    const raw = {
      id: 'bavarian-id',
      type: 'breed',
      attributes: {
        name: 'Bavarian Mountain Scent Hound',
        hypoallergenic: false,
        life: { min: 15, max: 12 }, // inverted range
        male_weight: { min: 20, max: 25 },
        coat: {}, // real API quirk observed on Bavarian Mountain Scent Hound
        images: [
          {
            id: 'img-null-attr',
            url: 'https://images.dogapi.dog/full.jpg',
            thumb: 'https://images.dogapi.dog/t.jpg',
            medium: 'https://images.dogapi.dog/m.jpg',
            large: 'https://images.dogapi.dog/l.jpg',
            attribution: {
              author: null,
              license: 'Public domain',
              license_url: null,
              source: 'wikimedia_commons',
              source_url: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
            },
          },
        ],
      },
    };

    const parsed = parseBreedResource(raw, 2000);
    expect(parsed).not.toBeNull();
    expect(parsed?.life).toEqual({ min: 12, max: 15 });
    expect(parsed?.coat).toEqual({ type: null, length: null, colors: [] });
    expect(parsed?.images[0]?.attribution.author).toBeNull();
    expect(parsed?.images[0]?.attribution.licenseUrl).toBeNull();
    expect(parsed?.sizeBand).toBe('medium');
  });

  it('skips malformed items in a paginated response without throwing', () => {
    const rawPage = {
      data: [
        { id: 'bad-no-attrs' },
        {
          id: 'valid-1',
          attributes: {
            name: 'Golden Retriever',
            male_weight: { min: 29, max: 34 },
          },
        },
      ],
      meta: { pagination: { current: 1, next: 2, last: 6, records: 283 } },
    };

    const page = parseBreedsPageResponse(rawPage);
    expect(page.breeds).toHaveLength(1);
    expect(page.skippedCount).toBe(1);
    expect(page.pagination.last).toBe(6);
    expect(page.breeds[0]?.sizeBand).toBe('large');
  });

  it('derives size bands accurately from weight and height fallbacks', () => {
    expect(deriveSizeBand({ min: 3, max: 6 }, null, null, null)).toBe('small');
    expect(deriveSizeBand({ min: 14, max: 20 }, null, null, null)).toBe('medium');
    expect(deriveSizeBand({ min: 28, max: 36 }, null, null, null)).toBe('large');
    expect(deriveSizeBand({ min: 50, max: 80 }, null, null, null)).toBe('giant');
    expect(deriveSizeBand(null, null, { min: 68, max: 74 }, null)).toBe('giant');
  });

  it('parses groups and single breed responses and rejects invalid shapes', () => {
    const groups = parseGroupsResponse({
      data: [
        {
          id: 'g-1',
          attributes: { name: 'Herding Group', description: 'Smart herders' },
          relationships: { breeds: { data: [{ id: '1' }, { id: '2' }] } },
        },
      ],
    });
    expect(groups).toEqual([
      { id: 'g-1', name: 'Herding Group', description: 'Smart herders', breedCount: 2 },
    ]);

    const single = parseSingleBreedResponse({
      data: { id: 'b-1', attributes: { name: 'Beagle' } },
    });
    expect(single.name).toBe('Beagle');
    expect(() => parseSingleBreedResponse({ data: { id: 'missing-name' } })).toThrow();
  });
});
