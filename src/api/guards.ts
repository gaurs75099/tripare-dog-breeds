import type {
  Breed,
  BreedCoat,
  BreedGroup,
  BreedImage,
  BreedListSummary,
  BreedOrigin,
  BreedSource,
  BreedTraits,
  ImageAttribution,
  NumericRange,
  PaginationMeta,
  SizeBand,
} from '../types/breed';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    const str = readString(item);
    if (str !== null) {
      result.push(str);
    }
  }
  return result;
}

function readFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function readClampedScore(value: unknown, fallback: number, min = 1, max = 5): number {
  const num = readFiniteNumber(value);
  if (num === null) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function parseNumericRange(value: unknown): NumericRange | null {
  if (!isRecord(value)) return null;
  const minRaw = readFiniteNumber(value.min);
  const maxRaw = readFiniteNumber(value.max);
  if (minRaw === null && maxRaw === null) return null;
  const a = minRaw ?? maxRaw ?? 0;
  const b = maxRaw ?? minRaw ?? 0;
  // Normalize inverted ranges cleanly
  return a <= b ? { min: a, max: b } : { min: b, max: a };
}

function parseOrigin(value: unknown): BreedOrigin {
  if (!isRecord(value)) {
    return { era: null, region: null, country: null };
  }
  return {
    era: readString(value.era),
    region: readString(value.region),
    country: readString(value.country),
  };
}

function parseCoat(value: unknown): BreedCoat {
  if (!isRecord(value)) {
    return { type: null, length: null, colors: [] };
  }
  const rawType = readString(value.type);
  const rawLength = readString(value.length);
  return {
    type: rawType ? rawType.toLowerCase() : null,
    length: rawLength ? rawLength.toLowerCase() : null,
    colors: readStringArray(value.colors),
  };
}

function parseTraits(value: unknown): BreedTraits {
  if (!isRecord(value)) {
    return {
      energy: 3,
      barking: 3,
      drooling: 1,
      grooming: 3,
      shedding: 3,
      trainability: 3,
      goodWithDogs: 3,
      exerciseMinutes: 45,
      apartmentFriendly: 3,
      goodWithChildren: 3,
      goodWithStrangers: 3,
      temperament: [],
    };
  }
  return {
    energy: readClampedScore(value.energy, 3),
    barking: readClampedScore(value.barking, 3),
    drooling: readClampedScore(value.drooling, 1),
    grooming: readClampedScore(value.grooming, 3),
    shedding: readClampedScore(value.shedding, 3),
    trainability: readClampedScore(value.trainability, 3),
    goodWithDogs: readClampedScore(value.good_with_dogs, 3),
    exerciseMinutes: readClampedScore(value.exercise_minutes, 45, 5, 240),
    apartmentFriendly: readClampedScore(value.apartment_friendly, 3),
    goodWithChildren: readClampedScore(value.good_with_children, 3),
    goodWithStrangers: readClampedScore(value.good_with_strangers, 3),
    temperament: readStringArray(value.temperament),
  };
}

function parseSources(value: unknown): readonly BreedSource[] {
  if (!Array.isArray(value)) return [];
  const sources: BreedSource[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const url = readString(item.url);
    const title = readString(item.title);
    if (url && title) {
      sources.push({ url, title });
    }
  }
  return sources;
}

function parseAttribution(value: unknown): ImageAttribution {
  if (!isRecord(value)) {
    return {
      author: null,
      license: null,
      licenseUrl: null,
      source: null,
      sourceUrl: null,
    };
  }
  return {
    author: readString(value.author),
    license: readString(value.license),
    licenseUrl: readString(value.license_url),
    source: readString(value.source),
    sourceUrl: readString(value.source_url),
  };
}

function parseImages(value: unknown): readonly BreedImage[] {
  if (!Array.isArray(value)) return [];
  const images: BreedImage[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const id = readString(item.id);
    const url = readString(item.url) ?? readString(item.large) ?? readString(item.medium) ?? readString(item.thumb);
    if (!id || !url) continue;
    images.push({
      id,
      url,
      thumb: readString(item.thumb),
      medium: readString(item.medium),
      large: readString(item.large),
      attribution: parseAttribution(item.attribution),
    });
  }
  return images;
}

export function deriveSizeBand(
  maleWeight: NumericRange | null,
  femaleWeight: NumericRange | null,
  maleHeight: NumericRange | null,
  femaleHeight: NumericRange | null
): SizeBand {
  const weightRange = maleWeight ?? femaleWeight;
  if (weightRange) {
    const avgKg = (weightRange.min + weightRange.max) / 2;
    if (avgKg < 10) return 'small';
    if (avgKg < 25) return 'medium';
    if (avgKg < 45) return 'large';
    return 'giant';
  }

  const heightRange = maleHeight ?? femaleHeight;
  if (heightRange) {
    const avgCm = (heightRange.min + heightRange.max) / 2;
    if (avgCm < 30) return 'small';
    if (avgCm < 50) return 'medium';
    if (avgCm < 65) return 'large';
    return 'giant';
  }

  return 'medium';
}

export function formatRangeLabel(range: NumericRange | null, unit: string, fallback = 'N/A'): string {
  if (!range) return fallback;
  if (range.min === range.max) return `${range.min} ${unit}`;
  return `${range.min}–${range.max} ${unit}`;
}

export function toBreedListSummary(breed: Breed): BreedListSummary {
  const primaryImage = breed.images[0];
  return {
    id: breed.id,
    name: breed.name,
    groupId: breed.groupId,
    sizeBand: breed.sizeBand,
    coatLength: breed.coat.length,
    coatType: breed.coat.type,
    hypoallergenic: breed.hypoallergenic,
    lifeSpanLabel: formatRangeLabel(breed.life, 'yrs'),
    weightLabel: formatRangeLabel(breed.maleWeight ?? breed.femaleWeight, 'kg'),
    thumbUrl: primaryImage?.thumb ?? primaryImage?.medium ?? primaryImage?.url ?? null,
    mediumUrl: primaryImage?.medium ?? primaryImage?.url ?? primaryImage?.thumb ?? null,
    temperamentPreview: breed.traits.temperament.slice(0, 2),
    otherNames: breed.otherNames,
    searchIndex: breed.searchIndex,
    traits: {
      goodWithChildren: breed.traits.goodWithChildren,
      goodWithDogs: breed.traits.goodWithDogs,
      goodWithStrangers: breed.traits.goodWithStrangers,
      apartmentFriendly: breed.traits.apartmentFriendly,
      trainability: breed.traits.trainability,
      energy: breed.traits.energy,
    },
  };
}

export function parseBreedResource(raw: unknown, now = Date.now()): Breed | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id);
  if (!id || !isRecord(raw.attributes)) return null;

  const attrs = raw.attributes;
  const name = readString(attrs.name);
  if (!name) return null;

  const life = parseNumericRange(attrs.life);
  const maleWeight = parseNumericRange(attrs.male_weight);
  const femaleWeight = parseNumericRange(attrs.female_weight);
  const maleHeight = parseNumericRange(attrs.male_height);
  const femaleHeight = parseNumericRange(attrs.female_height);
  const otherNames = readStringArray(attrs.other_names);

  let groupId: string | null = null;
  if (isRecord(raw.relationships) && isRecord(raw.relationships.group) && isRecord(raw.relationships.group.data)) {
    groupId = readString(raw.relationships.group.data.id);
  }

  const searchIndex = [name, ...otherNames].join(' ').toLowerCase();

  return {
    id,
    name,
    description: readString(attrs.description) ?? 'No description available for this breed.',
    hypoallergenic: Boolean(attrs.hypoallergenic),
    life,
    maleWeight,
    femaleWeight,
    maleHeight,
    femaleHeight,
    origin: parseOrigin(attrs.origin),
    coat: parseCoat(attrs.coat),
    traits: parseTraits(attrs.traits),
    otherNames,
    recognizedBy: readStringArray(attrs.recognized_by),
    sources: parseSources(attrs.sources),
    images: parseImages(attrs.images),
    groupId,
    sizeBand: deriveSizeBand(maleWeight, femaleWeight, maleHeight, femaleHeight),
    searchIndex,
    updatedAt: now,
  };
}

export interface ParsedBreedsPage {
  readonly breeds: readonly Breed[];
  readonly skippedCount: number;
  readonly pagination: PaginationMeta;
}

export function parseBreedsPageResponse(raw: unknown, now = Date.now()): ParsedBreedsPage {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    throw new Error('Malformed Dog API breeds page response: missing data array.');
  }

  const breeds: Breed[] = [];
  let skippedCount = 0;

  for (const item of raw.data) {
    const parsed = parseBreedResource(item, now);
    if (parsed) {
      breeds.push(parsed);
    } else {
      skippedCount += 1;
    }
  }

  let pagination: PaginationMeta = {
    current: 1,
    next: null,
    last: 1,
    records: breeds.length,
  };

  if (isRecord(raw.meta) && isRecord(raw.meta.pagination)) {
    const p = raw.meta.pagination;
    const current = readFiniteNumber(p.current) ?? 1;
    const next = readFiniteNumber(p.next);
    const last = readFiniteNumber(p.last) ?? current;
    const records = readFiniteNumber(p.records) ?? breeds.length;
    pagination = { current, next, last, records };
  }

  return { breeds, skippedCount, pagination };
}

export function parseSingleBreedResponse(raw: unknown, now = Date.now()): Breed {
  if (!isRecord(raw)) {
    throw new Error('Malformed Dog API single breed response.');
  }
  const parsed = parseBreedResource(raw.data, now);
  if (!parsed) {
    throw new Error('Malformed Dog API breed record in response.');
  }
  return parsed;
}

export function parseGroupsResponse(raw: unknown): readonly BreedGroup[] {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    throw new Error('Malformed Dog API groups response: missing data array.');
  }

  const groups: BreedGroup[] = [];
  for (const item of raw.data) {
    if (!isRecord(item) || !isRecord(item.attributes)) continue;
    const id = readString(item.id);
    const name = readString(item.attributes.name);
    if (!id || !name) continue;

    let breedCount = 0;
    if (
      isRecord(item.relationships) &&
      isRecord(item.relationships.breeds) &&
      Array.isArray(item.relationships.breeds.data)
    ) {
      breedCount = item.relationships.breeds.data.length;
    }

    groups.push({
      id,
      name,
      description: readString(item.attributes.description),
      breedCount,
    });
  }

  return groups;
}
