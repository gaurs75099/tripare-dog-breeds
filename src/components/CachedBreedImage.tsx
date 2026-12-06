import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageContentFit } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type ImageStyle, type StyleProp } from 'react-native';
import type { ImageVariant } from '../db/breedRepository';
import { useAppTheme } from '../hooks/useAppTheme';
import { imageCacheManager } from '../services/imageCache';
import { useBreedStore } from '../store/useBreedStore';
import type { AppThemeColors } from '../theme/tokens';

interface CachedBreedImageProps {
  readonly uri: string | null;
  readonly placeholderUri?: string | null;
  readonly variant: ImageVariant;
  readonly style?: StyleProp<ImageStyle>;
  readonly contentFit?: ImageContentFit;
  readonly accessibilityLabel?: string;
  readonly showOfflineHint?: boolean;
  readonly colors?: AppThemeColors;
  readonly recyclingKey?: string;
}

export const CachedBreedImage: React.FC<CachedBreedImageProps> = React.memo(
  ({
    uri,
    placeholderUri = null,
    variant,
    style,
    contentFit = 'cover',
    accessibilityLabel,
    showOfflineHint = false,
    colors: providedColors,
    recyclingKey,
  }) => {
    const fallbackTheme = useAppTheme();
    const colors = providedColors ?? fallbackTheme.colors;
    const isOffline = useBreedStore((s) => s.isOffline);

    const getInitialUri = (): string | null => {
      if (!uri) return null;
      const syncPrimary = imageCacheManager.getCachedUriSync(uri, variant);
      if (syncPrimary) return syncPrimary;
      if (isOffline && placeholderUri) {
        return imageCacheManager.getCachedUriSync(placeholderUri, 'thumb');
      }
      return isOffline ? null : uri;
    };

    const [resolvedUri, setResolvedUri] = useState<string | null>(getInitialUri);
    const [resolvedPlaceholder, setResolvedPlaceholder] = useState<string | null>(() =>
      imageCacheManager.getCachedUriSync(placeholderUri, 'thumb') ?? placeholderUri
    );
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      let active = true;
      setFailed(false);

      if (!uri) {
        setResolvedUri(null);
        return;
      }

      const syncPrimary = imageCacheManager.getCachedUriSync(uri, variant);
      if (syncPrimary) {
        setResolvedUri(syncPrimary);
        // Zero-SQLite/FS scroll fast-path: skip async resolution on cache hit
        return;
      }

      const syncFallback = placeholderUri
        ? imageCacheManager.getCachedUriSync(placeholderUri, 'thumb')
        : null;

      if (!isOffline) {
        setResolvedUri(uri);
      } else if (syncFallback) {
        setResolvedUri(syncFallback);
      } else {
        setResolvedUri(null);
      }

      void Promise.all([
        imageCacheManager.resolveImageUri(uri, variant, Date.now(), {
          offline: isOffline,
        }),
        placeholderUri
          ? imageCacheManager.resolveImageUri(placeholderUri, 'thumb', Date.now(), {
              offline: isOffline,
            })
          : Promise.resolve(null),
      ]).then(([primary, fallback]) => {
        if (!active) return;
        if (fallback) {
          setResolvedPlaceholder(fallback);
        }
        if (primary) {
          setResolvedUri(primary);
        } else if (fallback) {
          setResolvedUri(fallback);
        } else if (isOffline) {
          setResolvedUri(null);
        }
      });

      return () => {
        active = false;
      };
    }, [uri, placeholderUri, variant, isOffline]);

    const handleImageError = (): void => {
      if (resolvedPlaceholder && resolvedUri !== resolvedPlaceholder) {
        setResolvedUri(resolvedPlaceholder);
        return;
      }
      setFailed(true);
    };

    if (!resolvedUri || failed) {
      return (
        <View
          style={[
            styles.fallback,
            { backgroundColor: colors.surfaceMuted },
            style,
          ]}
          accessibilityLabel={accessibilityLabel ?? 'No breed photo available'}
        >
          <Ionicons name="paw-outline" size={26} color={colors.textMuted} />
          {showOfflineHint && isOffline ? (
            <Text style={[styles.offlineHint, { color: colors.textMuted }]}>
              Offline · Photo not cached
            </Text>
          ) : null}
        </View>
      );
    }

    return (
      <Image
        source={{ uri: resolvedUri }}
        placeholder={resolvedPlaceholder ? { uri: resolvedPlaceholder } : undefined}
        placeholderContentFit={contentFit}
        contentFit={contentFit}
        recyclingKey={recyclingKey ?? uri ?? resolvedUri}
        transition={variant === 'thumb' ? 0 : 180}
        cachePolicy="memory-disk"
        onError={handleImageError}
        style={style}
        accessibilityLabel={accessibilityLabel}
      />
    );
  }
);

CachedBreedImage.displayName = 'CachedBreedImage';

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  offlineHint: {
    fontSize: 12,
    fontWeight: '600',
  },
});
