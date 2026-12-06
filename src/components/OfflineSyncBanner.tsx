import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { useFreshnessLabel } from '../hooks/useFreshnessLabel';
import type { SyncProgress } from '../store/useBreedStore';
import { RADII, SPACING } from '../theme/tokens';
import type { SyncLifecycleStatus, SyncMetadata } from '../types/breed';

interface OfflineSyncBannerProps {
  readonly isOffline: boolean;
  readonly syncStatus: SyncLifecycleStatus;
  readonly syncMetadata: SyncMetadata;
  readonly syncProgress: SyncProgress | null;
  readonly cachedCount: number;
  readonly dismissed: boolean;
  readonly onRetry: () => void;
  readonly onDismiss: () => void;
}

export const OfflineSyncBanner: React.FC<OfflineSyncBannerProps> = React.memo(
  ({
    isOffline,
    syncStatus,
    syncMetadata,
    syncProgress,
    cachedCount,
    dismissed,
    onRetry,
    onDismiss,
  }) => {
    const { colors } = useAppTheme();
    const freshness = useFreshnessLabel(syncMetadata.lastSyncedAt);

    if (dismissed && !isOffline && syncStatus !== 'syncing') {
      return null;
    }

    if (syncStatus === 'syncing') {
      const progressText = syncProgress
        ? `Syncing breeds (page ${syncProgress.fetchedPages}/${syncProgress.totalPages} · ${syncProgress.breedsSoFar} loaded)...`
        : 'Syncing latest dog breeds...';
      return (
        <View
          style={[
            styles.banner,
            { backgroundColor: colors.infoBg, borderColor: colors.infoBorder },
          ]}
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator size="small" color={colors.infoText} />
          <Text style={[styles.text, { color: colors.infoText }]} numberOfLines={2}>
            {progressText}
          </Text>
        </View>
      );
    }

    if (isOffline) {
      const msg =
        cachedCount > 0
          ? `Offline mode · Showing ${cachedCount} cached breeds (${freshness})`
          : 'You appear to be offline. Connect to download breed catalog.';
      return (
        <View
          style={[
            styles.banner,
            { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
          ]}
          accessibilityLiveRegion="polite"
          testID="offline-banner"
        >
          <Ionicons name="cloud-offline-outline" size={18} color={colors.warningText} />
          <Text style={[styles.text, { color: colors.warningText }]} numberOfLines={2}>
            {msg}
          </Text>
        </View>
      );
    }

    if ((syncStatus === 'partial' || syncStatus === 'error') && syncMetadata.lastError) {
      const isErrorOnly = cachedCount === 0 || syncStatus === 'error';
      const bg = isErrorOnly ? colors.errorBg : colors.warningBg;
      const border = isErrorOnly ? colors.errorBorder : colors.warningBorder;
      const fg = isErrorOnly ? colors.errorText : colors.warningText;

      return (
        <View
          style={[styles.banner, { backgroundColor: bg, borderColor: border }]}
          accessibilityLiveRegion="polite"
          testID="sync-error-banner"
        >
          <Ionicons name="alert-circle-outline" size={18} color={fg} />
          <Text style={[styles.text, { color: fg }]} numberOfLines={2}>
            {cachedCount > 0
              ? `Showing ${cachedCount} cached breeds · ${syncMetadata.lastError}`
              : syncMetadata.lastError}
          </Text>
          <Pressable
            onPress={onRetry}
            style={[styles.actionBtn, { borderColor: fg }]}
            accessibilityRole="button"
            accessibilityLabel="Retry sync"
          >
            <Text style={[styles.actionText, { color: fg }]}>Retry</Text>
          </Pressable>
          {cachedCount > 0 ? (
            <Pressable
              onPress={onDismiss}
              style={styles.dismissBtn}
              accessibilityRole="button"
              accessibilityLabel="Dismiss sync warning"
            >
              <Ionicons name="close" size={16} color={fg} />
            </Pressable>
          ) : null}
        </View>
      );
    }

    return null;
  }
);

OfflineSyncBanner.displayName = 'OfflineSyncBanner';

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  text: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  actionBtn: {
    minHeight: 32,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  dismissBtn: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
