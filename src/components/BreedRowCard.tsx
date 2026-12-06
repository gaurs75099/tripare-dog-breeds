import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { RADII, SPACING, type AppThemeColors } from '../theme/tokens';
import type { BreedListSummary } from '../types/breed';
import { CachedBreedImage } from './CachedBreedImage';

interface BreedRowCardProps {
  readonly summary: BreedListSummary;
  readonly matchedAlias: string | null;
  readonly onPress: (breedId: string, breedName: string) => void;
  readonly colors?: AppThemeColors;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatCoatBadge(summary: BreedListSummary): string {
  if (summary.coatType === 'wire') return 'Wire coat';
  if (summary.coatLength) return `${capitalize(summary.coatLength)} coat`;
  if (summary.coatType) return `${capitalize(summary.coatType)} coat`;
  return 'Coat N/A';
}

export const BreedRowCard: React.FC<BreedRowCardProps> = React.memo(
  ({ summary, matchedAlias, onPress, colors: providedColors }) => {
    const fallbackTheme = useAppTheme();
    const colors = providedColors ?? fallbackTheme.colors;

    const sizeLabel = capitalize(summary.sizeBand);
    const coatLabel = formatCoatBadge(summary);
    const a11ySummary = `${summary.name}, ${sizeLabel} size, ${coatLabel}, lifespan ${summary.lifeSpanLabel}${
      summary.hypoallergenic ? ', hypoallergenic' : ''
    }`;

    return (
      <Pressable
        onPress={() => onPress(summary.id, summary.name)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.borderSubtle,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={a11ySummary}
        accessibilityHint="Opens full breed overview, traits, and photo gallery"
        testID={`breed-row-${summary.id}`}
      >
        <CachedBreedImage
          uri={summary.thumbUrl}
          variant="thumb"
          style={styles.thumbnail}
          colors={colors}
          recyclingKey={summary.id}
          accessibilityLabel={`Photo of ${summary.name}`}
        />

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text
              style={[styles.name, { color: colors.textPrimary }]}
              numberOfLines={1}
            >
              {summary.name}
            </Text>
            {summary.hypoallergenic ? (
              <View style={[styles.hypoBadge, { backgroundColor: colors.hypoBg }]}>
                <Text style={[styles.hypoText, { color: colors.hypoText }]}>Hypo</Text>
              </View>
            ) : null}
          </View>

          {matchedAlias ? (
            <Text
              style={[styles.aliasText, { color: colors.accent }]}
              numberOfLines={1}
            >
              Also known as: {matchedAlias}
            </Text>
          ) : null}

          <Text
            style={[styles.metaLine, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {sizeLabel} · {coatLabel} · {summary.lifeSpanLabel}
          </Text>

          {summary.temperamentPreview.length > 0 ? (
            <View style={styles.tagsRow}>
              {summary.temperamentPreview.map((trait) => (
                <View
                  key={trait}
                  style={[styles.tagPill, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Text
                    style={[styles.tagText, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {capitalize(trait)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    );
  }
);

BreedRowCard.displayName = 'BreedRowCard';

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 100,
    marginHorizontal: SPACING.lg,
    marginVertical: 5,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: SPACING.md,
  },
  thumbnail: {
    width: 68,
    height: 68,
    borderRadius: RADII.md,
  },
  content: {
    flex: 1,
    gap: 3,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  name: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  hypoBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  hypoText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  aliasText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaLine: {
    fontSize: 13,
    fontWeight: '500',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    overflow: 'hidden',
    gap: 6,
    marginTop: 2,
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
