import Ionicons from '@expo/vector-icons/Ionicons';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ListRenderItem,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRangeLabel } from '../api/guards';
import { CachedBreedImage } from '../components/CachedBreedImage';
import { EmptyState } from '../components/EmptyState';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ImageLightboxModal } from '../components/ImageLightboxModal';
import { ExerciseScaleBar, TraitScaleBar } from '../components/TraitScaleBar';
import { useAppTheme } from '../hooks/useAppTheme';
import { useBreedDetail } from '../hooks/useBreedDetail';
import { getVariantUrl, imageCacheManager } from '../services/imageCache';
import { useBreedStore } from '../store/useBreedStore';
import { RADII, SPACING } from '../theme/tokens';
import type { Breed, BreedImage } from '../types/breed';
import type { RootStackParamList } from '../types/navigation';

type DetailRouteProp = RouteProp<RootStackParamList, 'BreedDetail'>;
type DetailNavProp = NativeStackNavigationProp<RootStackParamList, 'BreedDetail'>;

type DetailTab = 'overview' | 'traits' | 'gallery';

const TABS: readonly { key: DetailTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'traits', label: 'Traits' },
  { key: 'gallery', label: 'Gallery' },
];

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const OverviewTab: React.FC<{
  readonly breed: Breed;
  readonly groupName: string;
}> = React.memo(({ breed, groupName }) => {
  const { colors } = useAppTheme();

  const metrics: readonly { label: string; value: string }[] = [
    { label: 'Life Span', value: formatRangeLabel(breed.life, 'years') },
    { label: 'Group', value: groupName.replace(' Group', '') },
    { label: 'Male Weight', value: formatRangeLabel(breed.maleWeight, 'kg') },
    { label: 'Female Weight', value: formatRangeLabel(breed.femaleWeight, 'kg') },
    { label: 'Male Height', value: formatRangeLabel(breed.maleHeight, 'cm') },
    { label: 'Female Height', value: formatRangeLabel(breed.femaleHeight, 'cm') },
  ];

  const hasOrigin =
    Boolean(breed.origin.country) ||
    Boolean(breed.origin.region) ||
    Boolean(breed.origin.era);

  return (
    <View style={styles.tabPanel} testID="overview-tab-panel">
      {/* Description */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>About</Text>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          {breed.description}
        </Text>
      </View>

      {/* Size & Lifespan Grid */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Vital Statistics
        </Text>
        <View style={styles.metricsGrid}>
          {metrics.map((m) => (
            <View
              key={m.label}
              style={[styles.metricBox, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                {m.label}
              </Text>
              <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                {m.value}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Coat Details */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Coat</Text>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          Length: {breed.coat.length ? capitalize(breed.coat.length) : 'Unknown'} · Type:{' '}
          {breed.coat.type ? capitalize(breed.coat.type) : 'Unknown'}
        </Text>
        {breed.coat.colors.length > 0 ? (
          <View style={styles.chipsWrap}>
            {breed.coat.colors.map((color) => (
              <View
                key={color}
                style={[styles.chip, { backgroundColor: colors.surfaceMuted }]}
              >
                <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                  {capitalize(color)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* Origin */}
      {hasOrigin ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Origin
          </Text>
          <View style={styles.originRows}>
            {breed.origin.country ? (
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                Country: {breed.origin.country}
              </Text>
            ) : null}
            {breed.origin.region ? (
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                Region: {breed.origin.region}
              </Text>
            ) : null}
            {breed.origin.era ? (
              <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
                Era: {breed.origin.era}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Other Names */}
      {breed.otherNames.length > 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Other Names
          </Text>
          <View style={styles.chipsWrap}>
            {breed.otherNames.map((alias) => (
              <View
                key={alias}
                style={[styles.chip, { backgroundColor: colors.surfaceMuted }]}
              >
                <Text style={[styles.chipText, { color: colors.textPrimary }]}>
                  {alias}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Recognizing Kennel Clubs */}
      {breed.recognizedBy.length > 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Recognizing Kennel Clubs
          </Text>
          <View style={styles.chipsWrap}>
            {breed.recognizedBy.map((club) => (
              <View
                key={club}
                style={[styles.chip, { backgroundColor: colors.groupBg }]}
              >
                <Text style={[styles.chipText, { color: colors.groupText }]}>
                  {club}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Reference Sources */}
      {breed.sources.length > 0 ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Breed Standards & References
          </Text>
          <View style={styles.sourcesList}>
            {breed.sources.map((src) => (
              <Pressable
                key={src.url}
                onPress={() => void Linking.openURL(src.url)}
                style={styles.sourceRow}
                accessibilityRole="link"
              >
                <Ionicons name="open-outline" size={16} color={colors.accent} />
                <Text
                  style={[styles.sourceLink, { color: colors.accent }]}
                  numberOfLines={2}
                >
                  {src.title}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
});

OverviewTab.displayName = 'OverviewTab';

const TraitsTab: React.FC<{ readonly breed: Breed }> = React.memo(({ breed }) => {
  const { colors } = useAppTheme();
  const t = breed.traits;

  return (
    <View style={styles.tabPanel} testID="traits-tab-panel">
      {/* Temperament Tags */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Temperament
        </Text>
        {t.temperament.length > 0 ? (
          <View style={styles.chipsWrap}>
            {t.temperament.map((tag) => (
              <View
                key={tag}
                style={[styles.chip, { backgroundColor: colors.accentSoft }]}
              >
                <Text style={[styles.chipText, { color: colors.accent }]}>
                  {capitalize(tag)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.bodyText, { color: colors.textMuted }]}>
            No temperament tags provided.
          </Text>
        )}
      </View>

      {/* Family & Social Traits */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Family & Social
        </Text>
        <View style={styles.traitsStack}>
          <TraitScaleBar label="Good with Children" value={t.goodWithChildren} />
          <TraitScaleBar label="Good with Dogs" value={t.goodWithDogs} />
          <TraitScaleBar label="Good with Strangers" value={t.goodWithStrangers} />
          <TraitScaleBar label="Apartment Friendly" value={t.apartmentFriendly} />
        </View>
      </View>

      {/* Energy, Exercise & Training */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Energy & Training
        </Text>
        <View style={styles.traitsStack}>
          <ExerciseScaleBar minutes={t.exerciseMinutes} />
          <TraitScaleBar label="Energy Level" value={t.energy} />
          <TraitScaleBar label="Trainability" value={t.trainability} />
          <TraitScaleBar label="Barking Tendency" value={t.barking} invertPolarity />
        </View>
      </View>

      {/* Care & Maintenance */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Grooming & Care
        </Text>
        <View style={styles.traitsStack}>
          <TraitScaleBar label="Grooming Needs" value={t.grooming} invertPolarity />
          <TraitScaleBar label="Shedding Level" value={t.shedding} invertPolarity />
          <TraitScaleBar label="Drooling Level" value={t.drooling} invertPolarity />
        </View>
      </View>
    </View>
  );
});

TraitsTab.displayName = 'TraitsTab';

const GalleryTab: React.FC<{
  readonly breed: Breed;
  readonly isOffline: boolean;
}> = React.memo(({ breed, isOffline }) => {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const galleryWidth = Math.min(width, 820) - SPACING.lg * 2;
  const flatListRef = useRef<FlatList<BreedImage>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxImage, setLightboxImage] = useState<BreedImage | null>(null);

  const onMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (galleryWidth <= 0) return;
      const idx = Math.round(e.nativeEvent.contentOffset.x / galleryWidth);
      setActiveIndex(Math.max(0, Math.min(breed.images.length - 1, idx)));
    },
    [galleryWidth, breed.images.length]
  );

  const slideStyle = useMemo(
    () => ({ width: galleryWidth, height: 270 }),
    [galleryWidth]
  );

  const keyExtractor = useCallback((img: BreedImage) => img.id, []);

  const getItemLayout = useCallback(
    (_data: ArrayLike<BreedImage> | null | undefined, index: number) => ({
      length: galleryWidth,
      offset: galleryWidth * index,
      index,
    }),
    [galleryWidth]
  );

  const renderGallerySlide: ListRenderItem<BreedImage> = useCallback(
    ({ item }) => (
      <Pressable
        onPress={() => setLightboxImage(item)}
        style={slideStyle}
        accessibilityRole="button"
        accessibilityLabel={`View full resolution photo of ${breed.name}`}
      >
        <CachedBreedImage
          uri={getVariantUrl(item, 'medium')}
          placeholderUri={getVariantUrl(item, 'thumb')}
          variant="medium"
          style={slideStyle}
          showOfflineHint
          accessibilityLabel={`${breed.name} gallery photo`}
        />
      </Pressable>
    ),
    [slideStyle, breed.name]
  );

  if (breed.images.length === 0) {
    return (
      <EmptyState
        title="No gallery images"
        description="This breed has no photos in the catalog."
      />
    );
  }

  const currentImage = breed.images[activeIndex] ?? breed.images[0]!;
  const authorLabel = currentImage.attribution.author ?? 'Unknown author';
  const licenseLabel = currentImage.attribution.license ?? 'License unspecified';
  const sourceLabel = currentImage.attribution.source ?? 'dogapi.dog';
  const cachedGalleryCount = isOffline
    ? imageCacheManager.countCachedGalleryImages(breed.images)
    : breed.images.length;

  return (
    <View style={styles.tabPanel} testID="gallery-tab-panel">
      {isOffline && cachedGalleryCount < breed.images.length ? (
        <View
          style={[
            styles.offlineGalleryNote,
            {
              backgroundColor: colors.warningBg,
              borderColor: colors.warningBorder,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={15}
            color={colors.warningText}
          />
          <Text
            style={[styles.offlineGalleryNoteText, { color: colors.warningText }]}
          >
            Offline · {cachedGalleryCount} of {breed.images.length} photos cached.
            Open this breed online to cache the full gallery.
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.galleryCard,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
      >
        <FlatList
          ref={flatListRef}
          data={breed.images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={keyExtractor}
          onMomentumScrollEnd={onMomentumEnd}
          getItemLayout={getItemLayout}
          renderItem={renderGallerySlide}
          initialNumToRender={2}
          windowSize={3}
        />

        <View style={styles.galleryControls}>
          <Text style={[styles.counterText, { color: colors.textSecondary }]}>
            Photo {activeIndex + 1} of {breed.images.length} · Tap image for HD
          </Text>
          <Pressable
            onPress={() => setLightboxImage(currentImage)}
            style={styles.zoomBtn}
            accessibilityRole="button"
            accessibilityLabel="Open full resolution lightbox"
          >
            <Ionicons name="expand-outline" size={18} color={colors.accent} />
          </Pressable>
        </View>

        {/* Thumbnail Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbStrip}
        >
          {breed.images.map((img, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <Pressable
                key={img.id}
                onPress={() => {
                  setActiveIndex(idx);
                  flatListRef.current?.scrollToIndex({ index: idx, animated: true });
                }}
                style={[
                  styles.thumbItem,
                  {
                    borderColor: isSelected ? colors.accent : 'transparent',
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Select photo ${idx + 1}`}
              >
                <CachedBreedImage
                  uri={getVariantUrl(img, 'thumb')}
                  variant="thumb"
                  style={styles.thumbImg}
                />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Image Attribution Card — explicitly surfaced */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
        ]}
        testID="image-attribution-card"
      >
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
          Photo Attribution
        </Text>
        <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
          Author: {authorLabel}
        </Text>
        <View style={styles.attrLinksRow}>
          {currentImage.attribution.licenseUrl ? (
            <Pressable
              onPress={() =>
                void Linking.openURL(currentImage.attribution.licenseUrl!)
              }
              accessibilityRole="link"
            >
              <Text style={[styles.attrLink, { color: colors.accent }]}>
                License: {licenseLabel}
              </Text>
            </Pressable>
          ) : (
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              License: {licenseLabel}
            </Text>
          )}

          {currentImage.attribution.sourceUrl ? (
            <Pressable
              onPress={() =>
                void Linking.openURL(currentImage.attribution.sourceUrl!)
              }
              accessibilityRole="link"
            >
              <Text style={[styles.attrLink, { color: colors.accent }]}>
                Source: {sourceLabel}
              </Text>
            </Pressable>
          ) : (
            <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
              Source: {sourceLabel}
            </Text>
          )}
        </View>
      </View>

      <ImageLightboxModal
        image={lightboxImage}
        breedName={breed.name}
        onClose={() => setLightboxImage(null)}
      />
    </View>
  );
});

GalleryTab.displayName = 'GalleryTab';

const BreedDetailContent: React.FC = () => {
  const route = useRoute<DetailRouteProp>();
  const navigation = useNavigation<DetailNavProp>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { breedId } = route.params;

  const { breed, groupName, isRefreshing, refreshError, refetchDetail } =
    useBreedDetail(breedId);
  const isOffline = useBreedStore((s) => s.isOffline);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');

  const enterOpacity = useRef(new Animated.Value(0)).current;
  const enterTranslateX = useRef(new Animated.Value(18)).current;
  const tabOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(enterOpacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(enterTranslateX, {
        toValue: 0,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]);
    anim.start();
    return () => {
      anim.stop();
    };
  }, [enterOpacity, enterTranslateX]);

  // Prefetch all gallery thumbnails & medium photos in background when viewing Detail online
  useEffect(() => {
    if (!breed || breed.images.length === 0) return;
    if (useBreedStore.getState().isOffline) return;
    void imageCacheManager.prefetchBreedGallery(breed.images, {
      isOffline: () => useBreedStore.getState().isOffline,
    });
  }, [breed]);

  const handleSelectTab = useCallback(
    (tab: DetailTab) => {
      if (tab === activeTab) return;
      tabOpacity.setValue(0.35);
      setActiveTab(tab);
      Animated.timing(tabOpacity, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    },
    [activeTab, tabOpacity]
  );

  const animatedContainerStyle = useMemo(
    () => ({
      flex: 1,
      opacity: enterOpacity,
      transform: [{ translateX: enterTranslateX }],
    }),
    [enterOpacity, enterTranslateX]
  );

  if (!breed) {
    return (
      <View
        style={[
          styles.screen,
          { backgroundColor: colors.background, paddingTop: insets.top },
        ]}
      >
        <EmptyState
          title="Breed not found in cache"
          description="Return to the breed list and sync to download this breed."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  const heroImage = breed.images[0] ?? null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Animated.View style={animatedContainerStyle}>
        <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom, SPACING.xxl) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.maxWidthContainer}>
          {/* Hero Header */}
          <View style={styles.heroContainer}>
            <CachedBreedImage
              uri={heroImage ? getVariantUrl(heroImage, 'medium') : null}
              placeholderUri={heroImage ? getVariantUrl(heroImage, 'thumb') : null}
              variant="medium"
              style={styles.heroImage}
              accessibilityLabel={`${breed.name} hero photo`}
            />
            <View
              style={[
                styles.heroOverlay,
                { paddingTop: insets.top + SPACING.sm },
              ]}
            >
              <View style={styles.heroNavRow}>
                <Pressable
                  onPress={() => navigation.goBack()}
                  style={styles.heroCircleBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Back to breed list"
                >
                  <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
                </Pressable>

                <Pressable
                  onPress={refetchDetail}
                  style={styles.heroCircleBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh breed details"
                >
                  {isRefreshing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="refresh" size={20} color="#FFFFFF" />
                  )}
                </Pressable>
              </View>

              <View style={styles.heroFooter}>
                <View style={styles.heroBadges}>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>
                      {groupName.replace(' Group', '')}
                    </Text>
                  </View>
                  <View style={styles.heroPill}>
                    <Text style={styles.heroPillText}>
                      {capitalize(breed.sizeBand)}
                    </Text>
                  </View>
                  {breed.hypoallergenic ? (
                    <View
                      style={[
                        styles.heroPill,
                        { backgroundColor: 'rgba(17, 107, 69, 0.9)' },
                      ]}
                    >
                      <Text style={styles.heroPillText}>Hypoallergenic</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.heroTitle}>{breed.name}</Text>
              </View>
            </View>
          </View>

          {refreshError ? (
            <View
              style={[
                styles.errorNote,
                {
                  backgroundColor: colors.warningBg,
                  borderColor: colors.warningBorder,
                },
              ]}
            >
              <Text style={[styles.errorNoteText, { color: colors.warningText }]}>
                Showing cached profile · {refreshError}
              </Text>
            </View>
          ) : null}

          {/* Segmented Tab Bar */}
          <View
            style={[
              styles.tabBar,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
            ]}
            accessibilityRole="tablist"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => handleSelectTab(tab.key)}
                  style={[
                    styles.tabBtn,
                    selected
                      ? { backgroundColor: colors.surface }
                      : undefined,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  testID={`detail-tab-${tab.key}`}
                >
                  <Text
                    style={[
                      styles.tabLabel,
                      {
                        color: selected ? colors.accent : colors.textSecondary,
                      },
                    ]}
                  >
                    {tab.label}
                    {tab.key === 'gallery' ? ` (${breed.images.length})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Active Tab Content wrapped in Tab-level ErrorBoundary */}
          <Animated.View style={{ opacity: tabOpacity }}>
            {activeTab === 'overview' ? (
              <ErrorBoundary featureName="Overview Tab" isDark={isDark}>
                <OverviewTab breed={breed} groupName={groupName} />
              </ErrorBoundary>
            ) : null}
            {activeTab === 'traits' ? (
              <ErrorBoundary featureName="Traits Tab" isDark={isDark}>
                <TraitsTab breed={breed} />
              </ErrorBoundary>
            ) : null}
            {activeTab === 'gallery' ? (
              <ErrorBoundary featureName="Gallery Tab" isDark={isDark}>
                <GalleryTab breed={breed} isOffline={isOffline} />
              </ErrorBoundary>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>
      </Animated.View>
    </View>
  );
};

export const BreedDetailScreen: React.FC = () => {
  const { isDark } = useAppTheme();
  return (
    <ErrorBoundary featureName="Breed Details" isDark={isDark}>
      <BreedDetailContent />
    </ErrorBoundary>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollBody: {
    flexGrow: 1,
  },
  maxWidthContainer: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  heroContainer: {
    height: 290,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 17, 21, 0.38)',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  heroNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroFooter: {
    gap: SPACING.sm,
  },
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  heroPill: {
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  errorNote: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    padding: SPACING.sm,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  errorNoteText: {
    fontSize: 12,
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
    padding: 4,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADII.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  tabPanel: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  bodyText: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  metricBox: {
    width: '48%',
    flexGrow: 1,
    padding: SPACING.md,
    borderRadius: RADII.md,
    gap: 2,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  metricValue: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  originRows: {
    gap: 4,
  },
  sourcesList: {
    gap: SPACING.sm,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 36,
  },
  sourceLink: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  traitsStack: {
    gap: SPACING.md,
  },
  galleryCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  offlineGalleryNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  offlineGalleryNoteText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  galleryControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  counterText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  zoomBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbStrip: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: SPACING.sm,
  },
  thumbItem: {
    borderWidth: 2,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  thumbImg: {
    width: 56,
    height: 56,
  },
  attrLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginTop: 2,
  },
  attrLink: {
    fontSize: 13.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
