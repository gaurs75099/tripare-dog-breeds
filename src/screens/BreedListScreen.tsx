import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { Image } from 'expo-image';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { BreedListSkeleton } from '../components/BreedListSkeleton';
import { BreedRowCard } from '../components/BreedRowCard';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { FilterSheetModal } from '../components/FilterSheetModal';
import { GroupSectionHeader } from '../components/GroupSectionHeader';
import { OfflineSyncBanner } from '../components/OfflineSyncBanner';
import { SearchBar } from '../components/SearchBar';
import { useAppTheme } from '../hooks/useAppTheme';
import { useBreedSync } from '../hooks/useBreedSync';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useFreshnessLabel } from '../hooks/useFreshnessLabel';
import {
  buildGroupedBreedList,
  countActiveFilters,
} from '../services/breedFilterEngine';
import { useBreedStore } from '../store/useBreedStore';
import { RADII, SPACING } from '../theme/tokens';
import type { BreedSectionListItem } from '../types/filter';
import type { RootStackParamList } from '../types/navigation';

type ListNavigationProp = NativeStackNavigationProp<RootStackParamList, 'BreedList'>;

const HEADER_LOGO = require('../../assets/icon.png') as number;

const FreshnessSubtitle: React.FC<{
  readonly countLabel: string;
  readonly lastSyncedAt: number | null;
  readonly color: string;
}> = React.memo(({ countLabel, lastSyncedAt, color }) => {
  const freshnessLabel = useFreshnessLabel(lastSyncedAt);
  return (
    <Text
      style={[styles.subtitle, { color }]}
      numberOfLines={1}
      testID="freshness-subtitle"
    >
      {countLabel} · {freshnessLabel}
    </Text>
  );
});

FreshnessSubtitle.displayName = 'FreshnessSubtitle';

const BreedListContent: React.FC = () => {
  const navigation = useNavigation<ListNavigationProp>();
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const { isHydrated, isSyncing, isOffline, triggerSync } = useBreedSync();

  const breedIds = useBreedStore((s) => s.breedIds);
  const summariesById = useBreedStore((s) => s.summariesById);
  const groupIds = useBreedStore((s) => s.groupIds);
  const groupsById = useBreedStore((s) => s.groupsById);
  const filters = useBreedStore((s) => s.filters);
  const syncStatus = useBreedStore((s) => s.syncStatus);
  const syncMetadata = useBreedStore((s) => s.syncMetadata);
  const syncProgress = useBreedStore((s) => s.syncProgress);
  const bannerDismissed = useBreedStore((s) => s.bannerDismissed);

  const setSearchQuery = useBreedStore((s) => s.setSearchQuery);
  const toggleGroupFilter = useBreedStore((s) => s.toggleGroupFilter);
  const toggleSizeBandFilter = useBreedStore((s) => s.toggleSizeBandFilter);
  const toggleCoatFilter = useBreedStore((s) => s.toggleCoatFilter);
  const setHypoallergenicFilter = useBreedStore((s) => s.setHypoallergenicFilter);
  const setSortOrder = useBreedStore((s) => s.setSortOrder);
  const setTraitThreshold = useBreedStore((s) => s.setTraitThreshold);
  const setFilters = useBreedStore((s) => s.setFilters);
  const resetFilters = useBreedStore((s) => s.resetFilters);
  const dismissBanner = useBreedStore((s) => s.dismissBanner);

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [searchInput, setSearchInput] = useState(filters.searchQuery);
  const debouncedSearch = useDebouncedValue(searchInput, 200);

  React.useEffect(() => {
    if (debouncedSearch !== filters.searchQuery) {
      setSearchQuery(debouncedSearch);
    }
  }, [debouncedSearch, filters.searchQuery, setSearchQuery]);

  const stickyHeaderConfig = useMemo(
    () => ({ useNativeDriver: Platform.OS !== 'web' }),
    []
  );
  const listContentContainerStyle = useMemo(
    () => ({ paddingBottom: Math.max(insets.bottom, SPACING.xxl) }),
    [insets.bottom]
  );
  const handleManualSync = useCallback(() => {
    void triggerSync(true);
  }, [triggerSync]);

  const orderedSummaries = useMemo(
    () =>
      breedIds
        .map((id) => summariesById[id])
        .filter((s): s is NonNullable<typeof s> => s !== undefined),
    [breedIds, summariesById]
  );

  const orderedGroups = useMemo(
    () =>
      groupIds
        .map((id) => groupsById[id])
        .filter((g): g is NonNullable<typeof g> => g !== undefined),
    [groupIds, groupsById]
  );

  const effectiveFilters = useMemo(
    () => ({ ...filters, searchQuery: debouncedSearch }),
    [filters, debouncedSearch]
  );

  const grouped = useMemo(
    () => buildGroupedBreedList(orderedSummaries, groupsById, effectiveFilters),
    [orderedSummaries, groupsById, effectiveFilters]
  );

  const activeFilterCount = useMemo(
    () => countActiveFilters(effectiveFilters),
    [effectiveFilters]
  );

  const handleBreedPress = useCallback(
    (breedId: string, breedName: string) => {
      navigation.navigate('BreedDetail', { breedId, breedName });
    },
    [navigation]
  );

  const handleResetAll = useCallback(() => {
    setSearchInput('');
    resetFilters();
  }, [resetFilters]);

  const renderItem: ListRenderItem<BreedSectionListItem> = useCallback(
    ({ item }) => {
      if (item.type === 'header') {
        return (
          <GroupSectionHeader
            title={item.title}
            count={item.count}
            colors={colors}
          />
        );
      }
      return (
        <BreedRowCard
          summary={item.summary}
          matchedAlias={item.matchedAlias}
          onPress={handleBreedPress}
          colors={colors}
        />
      );
    },
    [handleBreedPress, colors]
  );

  const keyExtractor = useCallback((item: BreedSectionListItem) => item.id, []);
  const getItemType = useCallback((item: BreedSectionListItem) => item.type, []);

  const showInitialSkeleton =
    (!isHydrated || isSyncing) && orderedSummaries.length === 0;

  const countLabel =
    grouped.matchingCount === grouped.totalCount
      ? `${grouped.totalCount} breeds`
      : `${grouped.matchingCount} of ${grouped.totalCount} breeds`;

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View style={styles.maxWidthContainer}>
        {/* Top App Header */}
        <View style={styles.header}>
          <View style={styles.headerBrandRow}>
            <Image
              source={HEADER_LOGO}
              contentFit="cover"
              style={styles.headerLogo}
              accessibilityLabel="Tripare Dog Breeds logo"
            />
            <View style={styles.headerTitles}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                Dog Breeds
              </Text>
              <FreshnessSubtitle
                countLabel={countLabel}
                lastSyncedAt={syncMetadata.lastSyncedAt}
                color={colors.textSecondary}
              />
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={toggleTheme}
              style={[
                styles.iconBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                isDark ? 'Switch to light theme' : 'Switch to dark theme'
              }
              testID="theme-toggle-button"
            >
              <Ionicons
                name={isDark ? 'sunny-outline' : 'moon-outline'}
                size={20}
                color={colors.textPrimary}
              />
            </Pressable>

            <Pressable
              onPress={() => void triggerSync(true)}
              disabled={isSyncing || isOffline}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: isSyncing || isOffline ? 0.5 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Sync breeds now"
            >
              <Ionicons name="refresh" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>

        {/* Offline / Partial Failure / Sync Banner */}
        <OfflineSyncBanner
          isOffline={isOffline}
          syncStatus={syncStatus}
          syncMetadata={syncMetadata}
          syncProgress={syncProgress}
          cachedCount={orderedSummaries.length}
          dismissed={bannerDismissed}
          onRetry={() => void triggerSync(true)}
          onDismiss={dismissBanner}
        />

        {/* Search + Sort + Filter Row */}
        <View style={styles.searchRow}>
          <SearchBar value={searchInput} onChangeText={setSearchInput} />
          {/* <Pressable
            onPress={() =>
              setSortOrder(filters.sortOrder === 'asc' ? 'desc' : 'asc')
            }
            style={[
              styles.sortBtn,
              {
                backgroundColor:
                  filters.sortOrder === 'desc' ? colors.accent : colors.surface,
                borderColor:
                  filters.sortOrder === 'desc' ? colors.accent : colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Sort breeds, currently ${
              filters.sortOrder === 'asc' ? 'A to Z' : 'Z to A'
            }`}
            testID="sort-toggle-button"
          >
            <Ionicons
              name="swap-vertical-outline"
              size={16}
              color={
                filters.sortOrder === 'desc'
                  ? colors.accentText
                  : colors.textPrimary
              }
            />
            <Text
              style={[
                styles.sortBtnText,
                {
                  color:
                    filters.sortOrder === 'desc'
                      ? colors.accentText
                      : colors.textPrimary,
                },
              ]}
            >
              {filters.sortOrder === 'asc' ? 'A–Z' : 'Z–A'}
            </Text>
          </Pressable> */}
          <Pressable
            onPress={() => setFilterModalOpen(true)}
            style={[
              styles.filterBtn,
              {
                backgroundColor:
                  activeFilterCount > 0 ? colors.accent : colors.surface,
                borderColor:
                  activeFilterCount > 0 ? colors.accent : colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Open filters${
              activeFilterCount > 0 ? `, ${activeFilterCount} active` : ''
            }`}
            testID="open-filters-button"
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={
                activeFilterCount > 0 ? colors.accentText : colors.textPrimary
              }
            />
            {activeFilterCount > 0 ? (
              <Text
                style={[styles.filterBadgeText, { color: colors.accentText }]}
              >
                {activeFilterCount}
              </Text>
            ) : null}
          </Pressable>
        </View>

        {/* Active Filter Chips */}
        <ActiveFilterChips
          filters={effectiveFilters}
          groupsById={groupsById}
          onRemoveGroup={toggleGroupFilter}
          onRemoveSize={toggleSizeBandFilter}
          onRemoveCoat={toggleCoatFilter}
          onClearHypoallergenic={() => setHypoallergenicFilter('any')}
          onResetSort={() => setSortOrder('asc')}
          onClearTrait={(k) => setTraitThreshold(k, undefined)}
          onResetAll={handleResetAll}
        />

        {/* Virtualized Grouped Breed List */}
        {showInitialSkeleton ? (
          <BreedListSkeleton />
        ) : (
          <FlashList
            data={grouped.items}
            extraData={colors}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            getItemType={getItemType}
            stickyHeaderIndices={[...grouped.stickyHeaderIndices]}
            stickyHeaderConfig={stickyHeaderConfig}
            drawDistance={1500}
            maxItemsInRecyclePool={40}
            maintainVisibleContentPosition={{ disabled: true }}
            contentContainerStyle={listContentContainerStyle}
            refreshControl={
              <RefreshControl
                refreshing={isSyncing && orderedSummaries.length > 0}
                onRefresh={handleManualSync}
                tintColor={colors.accent}
                colors={[colors.accent]}
              />
            }
            ListEmptyComponent={
              orderedSummaries.length === 0 ? (
                <EmptyState
                  title="No breeds cached yet"
                  description={
                    isOffline
                      ? 'Connect to the internet once to download all 283 dog breeds for offline browsing.'
                      : 'Pull down or tap retry to load the dog breed catalog.'
                  }
                  actionLabel={isOffline ? undefined : 'Load Breeds'}
                  onAction={
                    isOffline ? undefined : () => void triggerSync(true)
                  }
                />
              ) : (
                <EmptyState
                  title="No matching breeds"
                  description="Try clearing a filter or searching by a different name or alias."
                  actionLabel="Clear Filters"
                  onAction={handleResetAll}
                />
              )
            }
          />
        )}
      </View>

      <FilterSheetModal
        visible={filterModalOpen}
        currentFilters={effectiveFilters}
        groups={orderedGroups}
        summaries={orderedSummaries}
        onApply={setFilters}
        onClose={() => setFilterModalOpen(false)}
      />
    </View>
  );
};

export const BreedListScreen: React.FC = () => {
  const { isDark } = useAppTheme();
  return (
    <ErrorBoundary featureName="Breed Explorer" isDark={isDark}>
      <BreedListContent />
    </ErrorBoundary>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  maxWidthContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    gap: SPACING.md,
  },
  headerBrandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerLogo: {
    width: 40,
    height: 40,
    borderRadius: 11,
  },
  headerTitles: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  sortBtn: {
    minWidth: 58,
    height: 44,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  sortBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterBtn: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  filterBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
