import { fetchAllBreedsPaginated } from '../api/dogApi';
import { ApiRequestError, fetchJsonWithRetry } from '../api/retry';
import { MemoryBreedRepository } from '../db/breedRepository';
import { runFullBreedSync } from '../services/syncOrchestrator';

function makeRawBreed(id: string, name: string) {
  return {
    id,
    type: 'breed',
    attributes: {
      name,
      hypoallergenic: false,
      male_weight: { min: 15, max: 22 },
      coat: { length: 'short', type: 'smooth', colors: ['fawn'] },
    },
    relationships: {
      group: { data: { id: 'g-1', type: 'group' } },
    },
  };
}

describe('API retry and 6-page pagination merger', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('retries 500 errors with exponential backoff and succeeds', async () => {
    let attempts = 0;
    globalThis.fetch = jest.fn(async () => {
      attempts += 1;
      if (attempts < 3) {
        return new Response('Server Error', { status: 500 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const sleepCalls: number[] = [];
    const res = await fetchJsonWithRetry('https://dogapi.dog/api/v2/groups', {
      maxRetries: 3,
      baseDelayMs: 100,
      sleep: async (ms) => {
        sleepCalls.push(ms);
      },
    });

    expect(res).toEqual({ ok: true });
    expect(attempts).toBe(3);
    expect(sleepCalls).toHaveLength(2);
    expect(sleepCalls[1]!).toBeGreaterThan(sleepCalls[0]! * 1.1);
  });

  it('fails fast on 404 without retrying', async () => {
    let attempts = 0;
    globalThis.fetch = jest.fn(async () => {
      attempts += 1;
      return new Response('Not Found', { status: 404 });
    }) as typeof fetch;

    await expect(
      fetchJsonWithRetry('https://dogapi.dog/api/v2/breeds/missing', {
        maxRetries: 3,
        sleep: async () => undefined,
      })
    ).rejects.toBeInstanceOf(ApiRequestError);

    expect(attempts).toBe(1);
  });

  it('merges 6 paginated pages and recovers gracefully on partial page failure', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/groups')) {
        return new Response(
          JSON.stringify({
            data: [{ id: 'g-1', attributes: { name: 'Hound Group' } }],
          }),
          { status: 200 }
        );
      }

      const match = url.match(/page\[number\]=(\d+)/);
      const pageNum = match ? Number(match[1]) : 1;

      if (pageNum === 4) {
        return new Response('Gateway Timeout', { status: 504 });
      }

      return new Response(
        JSON.stringify({
          data: [makeRawBreed(`breed-p${pageNum}`, `Breed Page ${pageNum}`)],
          meta: {
            pagination: {
              current: pageNum,
              next: pageNum < 6 ? pageNum + 1 : null,
              last: 6,
              records: 6,
            },
          },
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const result = await fetchAllBreedsPaginated({
      maxRetries: 0,
      concurrency: 3,
    });

    expect(result.totalPages).toBe(6);
    expect(result.breeds).toHaveLength(5);
    expect(result.failedPages).toEqual([4]);
    expect(result.isPartial).toBe(true);

    // Ensure syncOrchestrator preserves cached breeds on partial sync
    const repo = new MemoryBreedRepository(false);
    await repo.init();
    const cachedOld = {
      ...result.breeds[0]!,
      id: 'cached-extra',
      name: 'Cached Extra Breed',
    };
    await repo.upsertSingleBreed(cachedOld);

    const outcome = await runFullBreedSync({ repository: repo });
    expect(outcome.metadata.isPartial).toBe(true);
    expect(outcome.breeds.some((b) => b.id === 'cached-extra')).toBe(true);
    expect(outcome.breeds).toHaveLength(6);
  });
});
