import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { parseBreedResource } from '../api/guards';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { MemoryBreedRepository, setBreedRepositoryForTesting } from '../db/breedRepository';
import { BreedDetailScreen } from '../screens/BreedDetailScreen';
import { BreedListScreen } from '../screens/BreedListScreen';
import { useBreedStore } from '../store/useBreedStore';
import { INITIAL_FILTER_STATE } from '../types/filter';
import type { RootStackParamList } from '../types/navigation';

function createTestRepo() {
  const repo = new MemoryBreedRepository(false);
  const b1 = parseBreedResource({
    id: 'breed-1',
    attributes: {
      name: 'Affenpinscher',
      description: 'Playful monkey terrier.',
      hypoallergenic: true,
      life: { min: 14, max: 16 },
      male_weight: { min: 4, max: 6 },
      female_weight: { min: 4, max: 6 },
      male_height: { min: 23, max: 29 },
      female_height: { min: 23, max: 29 },
      origin: { era: '17th century', region: 'Central Europe', country: 'Germany' },
      coat: { type: 'wire', length: 'short', colors: ['black'] },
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
      other_names: ['Monkey Terrier'],
      recognized_by: ['AKC'],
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
            source_url: 'https://commons.wikimedia.org/wiki/File:Affenpinscher.jpg',
          },
        },
      ],
    },
    relationships: { group: { data: { id: 'g-toy', type: 'group' } } },
  })!;

  const b2 = parseBreedResource({
    id: 'breed-2',
    attributes: {
      name: 'Border Collie',
      description: 'Highly intelligent herding breed.',
      hypoallergenic: false,
      male_weight: { min: 14, max: 20 },
      coat: { type: 'double', length: 'medium', colors: ['black', 'white'] },
    },
    relationships: { group: { data: { id: 'g-herding', type: 'group' } } },
  })!;

  return { repo, breeds: [b1, b2] };
}

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } },
  });
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <QueryClientProvider client={client}>
        <NavigationContainer>{ui}</NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

describe('Screens & ErrorBoundary integration', () => {
  beforeEach(async () => {
    const { repo, breeds } = createTestRepo();
    await repo.init();
    await repo.upsertGroups([
      { id: 'g-toy', name: 'Toy Group', description: null, breedCount: 1 },
      { id: 'g-herding', name: 'Herding Group', description: null, breedCount: 1 },
    ]);
    await repo.upsertBreeds(breeds);
    await repo.setSyncMetadata({
      lastSyncedAt: Date.now(),
      totalRecords: 2,
      isPartial: false,
      failedPages: [],
      lastError: null,
    });
    setBreedRepositoryForTesting(repo);

    useBreedStore.setState({
      hydrated: false,
      breedsById: {},
      breedIds: [],
      summariesById: {},
      groupsById: {},
      groupIds: [],
      filters: INITIAL_FILTER_STATE,
      syncStatus: 'idle',
      isOffline: false,
      bannerDismissed: false,
    });
  });

  afterEach(() => {
    setBreedRepositoryForTesting(null);
  });

  it('renders cached breeds, offline banner, and filters by other_names', async () => {
    const Stack = createNativeStackNavigator<RootStackParamList>();
    await renderWithProviders(
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="BreedList" component={BreedListScreen} />
        <Stack.Screen name="BreedDetail" component={BreedDetailScreen} />
      </Stack.Navigator>
    );

    await waitFor(() => {
      expect(screen.getByText('Affenpinscher')).toBeTruthy();
      expect(screen.getByText('Border Collie')).toBeTruthy();
    });

    // Simulate offline banner
    await act(async () => {
      useBreedStore.getState().setOffline(true);
    });
    await waitFor(() => {
      expect(screen.getByTestId('offline-banner')).toBeTruthy();
    });

    // Search by other_names ("Monkey")
    await fireEvent.changeText(screen.getByTestId('breed-search-input'), 'Monkey');
    await waitFor(() => {
      expect(screen.getByText('Affenpinscher')).toBeTruthy();
      expect(screen.queryByText('Border Collie')).toBeNull();
    });
  });

  it('switches BreedDetailScreen tabs and surfaces image attribution', async () => {
    useBreedStore.getState().setOffline(true);
    const { breeds } = createTestRepo();
    useBreedStore.getState().hydrateFromCache({
      breeds,
      groups: [{ id: 'g-toy', name: 'Toy Group', description: null, breedCount: 1 }],
      syncMetadata: {
        lastSyncedAt: Date.now(),
        totalRecords: 2,
        isPartial: false,
        failedPages: [],
        lastError: null,
      },
    });

    const Stack = createNativeStackNavigator<RootStackParamList>();
    await renderWithProviders(
      <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="BreedDetail">
        <Stack.Screen name="BreedList" component={BreedListScreen} />
        <Stack.Screen
          name="BreedDetail"
          component={BreedDetailScreen}
          initialParams={{ breedId: 'breed-1', breedName: 'Affenpinscher' }}
        />
      </Stack.Navigator>
    );

    expect(screen.getByTestId('overview-tab-panel')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('detail-tab-traits'));
    expect(screen.getByTestId('traits-tab-panel')).toBeTruthy();
    expect(screen.getByText('30 min/day')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('detail-tab-gallery'));
    expect(screen.getByTestId('gallery-tab-panel')).toBeTruthy();
    expect(screen.getByTestId('image-attribution-card')).toBeTruthy();
    expect(screen.getByText('Author: Futurebreak')).toBeTruthy();
    expect(screen.getByText('License: CC0')).toBeTruthy();
  });

  it('recovers gracefully via ErrorBoundary when a child throws', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let shouldThrow = true;

    const Bomb: React.FC = () => {
      if (shouldThrow) {
        throw new Error('Simulated render crash');
      }
      return <Text>Recovered cleanly</Text>;
    };

    await render(
      <ErrorBoundary featureName="Test Feature">
        <Bomb />
      </ErrorBoundary>
    );

    expect(screen.getByText('Test Feature ran into a problem')).toBeTruthy();
    shouldThrow = false;
    await fireEvent.press(screen.getByText('Try Again'));
    expect(screen.getByText('Recovered cleanly')).toBeTruthy();

    spy.mockRestore();
  });

  it('preserves breedIds reference stability on single-breed enrichment with unchanged name', () => {
    const { breeds } = createTestRepo();
    useBreedStore.getState().hydrateFromCache({
      breeds,
      groups: [],
      syncMetadata: {
        lastSyncedAt: Date.now(),
        totalRecords: 2,
        isPartial: false,
        failedPages: [],
        lastError: null,
      },
    });
    const prevIds = useBreedStore.getState().breedIds;
    const prevSummaries = useBreedStore.getState().summariesById;

    useBreedStore.getState().upsertSingleBreed({
      ...breeds[0]!,
      description: 'Enriched description without changing list summary.',
      updatedAt: Date.now() + 1000,
    });

    expect(useBreedStore.getState().breedIds).toBe(prevIds);
    expect(useBreedStore.getState().summariesById).toBe(prevSummaries);
  });
});
