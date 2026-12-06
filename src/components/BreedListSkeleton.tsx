import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { RADII, SPACING } from '../theme/tokens';

const SKELETON_ROWS = [1, 2, 3, 4, 5, 6] as const;

export const BreedListSkeleton: React.FC = () => {
  const { colors } = useAppTheme();

  return (
    <View style={styles.container} accessibilityLabel="Loading dog breeds">
      {SKELETON_ROWS.map((idx) => (
        <View
          key={idx}
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderSubtle },
          ]}
        >
          <View style={[styles.thumb, { backgroundColor: colors.surfaceMuted }]} />
          <View style={styles.lines}>
            <View
              style={[
                styles.linePrimary,
                { backgroundColor: colors.surfaceMuted },
              ]}
            />
            <View
              style={[
                styles.lineSecondary,
                { backgroundColor: colors.surfaceMuted },
              ]}
            />
            <View style={styles.tags}>
              <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]} />
              <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: SPACING.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 96,
    marginHorizontal: SPACING.lg,
    marginVertical: 5,
    padding: SPACING.md,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: SPACING.md,
  },
  thumb: {
    width: 68,
    height: 68,
    borderRadius: RADII.md,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
  linePrimary: {
    height: 16,
    width: '62%',
    borderRadius: RADII.sm,
  },
  lineSecondary: {
    height: 12,
    width: '82%',
    borderRadius: RADII.sm,
  },
  tags: {
    flexDirection: 'row',
    gap: 6,
  },
  pill: {
    height: 18,
    width: 64,
    borderRadius: RADII.pill,
  },
});
