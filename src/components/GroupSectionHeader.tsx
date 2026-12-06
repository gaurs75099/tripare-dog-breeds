import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { RADII, SPACING, type AppThemeColors } from '../theme/tokens';

interface GroupSectionHeaderProps {
  readonly title: string;
  readonly count: number;
  readonly colors?: AppThemeColors;
}

export const GroupSectionHeader: React.FC<GroupSectionHeaderProps> = React.memo(
  ({ title, count, colors: providedColors }) => {
    const fallbackTheme = useAppTheme();
    const colors = providedColors ?? fallbackTheme.colors;

    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.headerStickyBg,
            borderBottomColor: colors.borderSubtle,
          },
        ]}
        accessibilityRole="header"
        accessibilityLabel={`${title}, ${count} ${count === 1 ? 'breed' : 'breeds'}`}
      >
        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        <View style={[styles.badge, { backgroundColor: colors.groupBg }]}>
          <Text style={[styles.badgeText, { color: colors.groupText }]}>{count}</Text>
        </View>
      </View>
    );
  }
);

GroupSectionHeader.displayName = 'GroupSectionHeader';

const styles = StyleSheet.create({
  container: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    flex: 1,
  },
  badge: {
    minWidth: 28,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
