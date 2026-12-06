import { ENV } from '../config/env';
import type { Breed, BreedGroup } from '../types/breed';
import {
  parseBreedsPageResponse,
  parseGroupsResponse,
  parseSingleBreedResponse,
  type ParsedBreedsPage,
} from './guards';
import { fetchJsonWithRetry } from './retry';

export interface PaginatedFetchProgress {
  readonly fetchedPages: number;
  readonly totalPages: number;
  readonly breedsSoFar: number;
}

export interface PaginatedBreedsResult {
  readonly breeds: readonly Breed[];
  readonly totalPages: number;
  readonly totalExpectedRecords: number;
  readonly failedPages: readonly number[];
  readonly skippedMalformedCount: number;
  readonly isPartial: boolean;
}

export interface FetchAllBreedsOptions {
  readonly baseUrl?: string;
  readonly pageSize?: number;
  readonly maxRetries?: number;
  readonly timeoutMs?: number;
  readonly concurrency?: number;
  readonly signal?: AbortSignal;
  readonly onPageFetched?: (page: ParsedBreedsPage, progress: PaginatedFetchProgress) => void;
}

export async function fetchGroups(options?: {
  readonly baseUrl?: string;
  readonly maxRetries?: number;
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
}): Promise<readonly BreedGroup[]> {
  const baseUrl = options?.baseUrl ?? ENV.apiBaseUrl;
  const payload = await fetchJsonWithRetry(`${baseUrl}/groups`, {
    maxRetries: options?.maxRetries ?? ENV.apiMaxRetries,
    timeoutMs: options?.timeoutMs ?? ENV.apiTimeoutMs,
    signal: options?.signal,
  });
  return parseGroupsResponse(payload);
}

export async function fetchBreedsPage(
  pageNumber: number,
  options?: {
    readonly baseUrl?: string;
    readonly pageSize?: number;
    readonly maxRetries?: number;
    readonly timeoutMs?: number;
    readonly signal?: AbortSignal;
  }
): Promise<ParsedBreedsPage> {
  const baseUrl = options?.baseUrl ?? ENV.apiBaseUrl;
  const pageSize = options?.pageSize ?? ENV.apiPageSize;
  const url = `${baseUrl}/breeds?page[number]=${pageNumber}&page[size]=${pageSize}`;

  const payload = await fetchJsonWithRetry(url, {
    maxRetries: options?.maxRetries ?? ENV.apiMaxRetries,
    timeoutMs: options?.timeoutMs ?? ENV.apiTimeoutMs,
    signal: options?.signal,
  });
  return parseBreedsPageResponse(payload);
}

export async function fetchBreedById(
  breedId: string,
  options?: {
    readonly baseUrl?: string;
    readonly maxRetries?: number;
    readonly timeoutMs?: number;
    readonly signal?: AbortSignal;
  }
): Promise<Breed> {
  const baseUrl = options?.baseUrl ?? ENV.apiBaseUrl;
  const url = `${baseUrl}/breeds/${encodeURIComponent(breedId)}`;
  const payload = await fetchJsonWithRetry(url, {
    maxRetries: options?.maxRetries ?? ENV.apiMaxRetries,
    timeoutMs: options?.timeoutMs ?? ENV.apiTimeoutMs,
    signal: options?.signal,
  });
  return parseSingleBreedResponse(payload);
}

/**
 * Fetches page 1 first to discover `meta.pagination.last`, progressively delivers page 1,
 * then fetches remaining pages with bounded concurrency using `Promise.allSettled` so
 * partial network failures still return all successfully fetched breeds.
 */
export async function fetchAllBreedsPaginated(
  options?: FetchAllBreedsOptions
): Promise<PaginatedBreedsResult> {
  const baseUrl = options?.baseUrl ?? ENV.apiBaseUrl;
  const pageSize = options?.pageSize ?? ENV.apiPageSize;
  const maxRetries = options?.maxRetries ?? ENV.apiMaxRetries;
  const timeoutMs = options?.timeoutMs ?? ENV.apiTimeoutMs;
  const concurrency = Math.max(1, options?.concurrency ?? 3);

  const firstPage = await fetchBreedsPage(1, {
    baseUrl,
    pageSize,
    maxRetries,
    timeoutMs,
    signal: options?.signal,
  });

  const totalPages = Math.max(1, firstPage.pagination.last);
  const breedMap = new Map<string, Breed>();
  let skippedMalformedCount = firstPage.skippedCount;
  let fetchedPageCount = 1;

  for (const breed of firstPage.breeds) {
    breedMap.set(breed.id, breed);
  }

  options?.onPageFetched?.(firstPage, {
    fetchedPages: fetchedPageCount,
    totalPages,
    breedsSoFar: breedMap.size,
  });

  const remainingPages: number[] = [];
  for (let p = 2; p <= totalPages; p += 1) {
    remainingPages.push(p);
  }

  const failedPages: number[] = [];

  for (let idx = 0; idx < remainingPages.length; idx += concurrency) {
    if (options?.signal?.aborted) {
      failedPages.push(...remainingPages.slice(idx));
      break;
    }

    const batch = remainingPages.slice(idx, idx + concurrency);
    const settled = await Promise.allSettled(
      batch.map((pageNum) =>
        fetchBreedsPage(pageNum, {
          baseUrl,
          pageSize,
          maxRetries,
          timeoutMs,
          signal: options?.signal,
        })
      )
    );

    settled.forEach((result, batchIdx) => {
      const pageNum = batch[batchIdx];
      if (pageNum === undefined) return;

      if (result.status === 'fulfilled') {
        const page = result.value;
        fetchedPageCount += 1;
        skippedMalformedCount += page.skippedCount;
        for (const breed of page.breeds) {
          breedMap.set(breed.id, breed);
        }
        options?.onPageFetched?.(page, {
          fetchedPages: fetchedPageCount,
          totalPages,
          breedsSoFar: breedMap.size,
        });
      } else {
        failedPages.push(pageNum);
      }
    });
  }

  return {
    breeds: Array.from(breedMap.values()),
    totalPages,
    totalExpectedRecords: firstPage.pagination.records,
    failedPages,
    skippedMalformedCount,
    isPartial: failedPages.length > 0,
  };
}
