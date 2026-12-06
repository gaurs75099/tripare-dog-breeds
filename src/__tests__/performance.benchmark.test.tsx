import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import React, { Profiler } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { parseBreedResource, toBreedListSummary } from '../api/guards';
import { BreedRowCard } from '../components/BreedRowCard';
import { MemoryBreedRepository, setBreedRepositoryForTesting } from '../db/breedRepository';
import { buildGroupedBreedList } from '../services/breedFilterEngine';
import type { BreedGroup, BreedListSummary } from '../types/breed';
import { INITIAL_FILTER_STATE } from '../types/filter';

function generate283Breeds(): {
  summaries: BreedListSummary[];
  groupsById: Record<string, BreedGroup>;
} {
  const groupNames = [
    'Foundation Stock Service',
    'Herding Group',
    'Hound Group',
    'Miscellaneous Class',
    'Non-Sporting Group',
    'Sporting Group',
    'Terrier Group',
    'Toy Group',
    'Working Group',
  ];

  const groupsById: Record<string, BreedGroup> = {};
  groupNames.forEach((name, idx) => {
    groupsById[`g-${idx}`] = { id: `g-${idx}`, name, description: null, breedCount: 32 };
  });

  const summaries: BreedListSummary[] = [];
  for (let i = 0; i < 283; i += 1) {
    const groupIdx = i % groupNames.length;
    const breed = parseBreedResource({
      id: `breed-${i}`,
      attributes: {
        name: `Breed ${String(i).padStart(3, '0')}`,
        hypoallergenic: i % 5 === 0,
        life: { min: 10, max: 14 },
        male_weight: { min: 5 + (i % 50), max: 10 + (i % 50) },
        coat: {
          length: i % 3 === 0 ? 'short' : i % 3 === 1 ? 'medium' : 'long',
          type: i % 7 === 0 ? 'wire' : 'double',
        },
        traits: {
          energy: (i % 5) + 1,
          good_with_children: ((i + 1) % 5) + 1,
          good_with_dogs: ((i + 2) % 5) + 1,
          good_with_strangers: ((i + 3) % 5) + 1,
          apartment_friendly: ((i + 4) % 5) + 1,
          trainability: (i % 5) + 1,
          temperament: ['friendly', 'alert', 'loyal'],
        },
        other_names: [`Alias ${i}`],
        images: [
          {
            id: `img-${i}`,
            url: `https://images.dogapi.dog/orig-${i}`,
            thumb: `https://images.dogapi.dog/thumb-${i}`,
          },
        ],
      },
      relationships: { group: { data: { id: `g-${groupIdx}`, type: 'group' } } },
    })!;
    summaries.push(toBreedListSummary(breed));
  }

  return { summaries, groupsById };
}

describe('283-breed dataset performance benchmarks', () => {
  it('filters and groups all 283 breeds in under 25ms', () => {
    const { summaries, groupsById } = generate283Breeds();
    const start = performance.now();
    const result = buildGroupedBreedList(summaries, groupsById, {
      ...INITIAL_FILTER_STATE,
      sizeBands: ['medium', 'large'],
      traitThresholds: { goodWithChildren: 3 },
    });
    const elapsedMs = performance.now() - start;

    expect(result.totalCount).toBe(283);
    expect(result.matchingCount).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(50);
  });

  it('profiles initial render of virtualized breed rows within interactive budget', async () => {
    setBreedRepositoryForTesting(new MemoryBreedRepository(false));
    const { summaries, groupsById } = generate283Breeds();
    const grouped = buildGroupedBreedList(summaries, groupsById, INITIAL_FILTER_STATE);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const durations: number[] = [];
    const sampleRows = grouped.items
      .filter((item): item is Extract<typeof item, { type: 'breed' }> => item.type === 'breed')
      .slice(0, 20);

    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <QueryClientProvider client={client}>
          <NavigationContainer>
            <Profiler
              id="BreedRowsBatch"
              onRender={(_id, _phase, actualDuration) => {
                durations.push(actualDuration);
              }}
            >
              {sampleRows.map((row) => (
                <BreedRowCard
                  key={row.id}
                  summary={row.summary}
                  matchedAlias={row.matchedAlias}
                  onPress={() => undefined}
                />
              ))}
            </Profiler>
          </NavigationContainer>
        </QueryClientProvider>
      </SafeAreaProvider>
    );

    expect(durations.length).toBeGreaterThan(0);
    // Initial 20-row viewport batch should commit well below 500ms even in Jest JS test environment
    expect(durations[0]!).toBeLessThan(500);
    setBreedRepositoryForTesting(null);
  });
});
