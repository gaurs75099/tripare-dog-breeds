import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { RADII, SPACING } from '../theme/tokens';
import type { BreedGroup, CoatFilterOption, SizeBand } from '../types/breed';
import type { FilterState, TraitFilterKey } from '../types/filter';

interface ActiveFilterChipsProps {
  readonly filters: FilterState;
  readonly groupsById: Readonly<Record<string, BreedGroup>>;
  readonly onRemoveGroup: (groupId: string) => void;
  readonly onRemoveSize: (band: SizeBand) => void;
  readonly onRemoveCoat: (coat: CoatFilterOption) => void;
  readonly onClearHypoallergenic: () => void;
  readonly onResetSort: () => void;
  readonly onClearTrait: (key: TraitFilterKey) => void;
  readonly onResetAll: () => void;
}

const TRAIT_SHORT_LABELS: Record<TraitFilterKey, string> = {
  goodWithChildren: 'Kids',
  goodWithDogs: 'Dogs',
  goodWithStrangers: 'Strangers',
  apartmentFriendly: 'Apartment',
  trainability: 'Trainable',
};

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export const ActiveFilterChips: React.FC<ActiveFilterChipsProps> = React.memo(
  ({
    filters,
    groupsById,
    onRemoveGroup,
    onRemoveSize,
    onRemoveCoat,
    onClearHypoallergenic,
    onResetSort,
    onClearTrait,
    onResetAll,
  }) => {
    const { colors } = useAppTheme();

    const chips: Array<{ key: string; label: string; onPress: () => void }> = [];

    for (const groupId of filters.groupIds) {
      const name = groupsById[groupId]?.name ?? groupId;
      chips.push({
        key: `group:${groupId}`,
        label: name.replace(' Group', ''),
        onPress: () => onRemoveGroup(groupId),
      });
    }

    for (const band of filters.sizeBands) {
      chips.push({
        key: `size:${band}`,
        label: `Size: ${capitalize(band)}`,
        onPress: () => onRemoveSize(band),
      });
    }

    for (const coat of filters.coatOptions) {
      chips.push({
        key: `coat:${coat}`,
        label: `Coat: ${capitalize(coat)}`,
        onPress: () => onRemoveCoat(coat),
      });
    }

    if (filters.hypoallergenic !== 'any') {
      chips.push({
        key: 'hypo',
        label:
          filters.hypoallergenic === 'yes'
            ? 'Hypoallergenic: Yes'
            : 'Hypoallergenic: No',
        onPress: onClearHypoallergenic,
      });
    }

    if (filters.sortOrder === 'desc') {
      chips.push({
        key: 'sort',
        label: 'Sort: Z–A',
        onPress: onResetSort,
      });
    }

    (Object.entries(filters.traitThresholds) as Array<[TraitFilterKey, number | undefined]>).forEach(
      ([traitKey, threshold]) => {
        if (threshold !== undefined && threshold > 1) {
          chips.push({
            key: `trait:${traitKey}`,
            label: `${TRAIT_SHORT_LABELS[traitKey]} ${threshold}+`,
            onPress: () => onClearTrait(traitKey),
          });
        }
      }
    );

    if (chips.length === 0) {
      return null;
    }

    return (
      <View style={styles.wrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <Pressable
            onPress={onResetAll}
            style={[
              styles.clearAllChip,
              { borderColor: colors.border, backgroundColor: colors.surfaceMuted },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Clear all active filters"
          >
            <Text style={[styles.clearAllText, { color: colors.textSecondary }]}>
              Clear all
            </Text>
          </Pressable>
          {chips.map((chip) => (
            <Pressable
              key={chip.key}
              onPress={chip.onPress}
              style={[
                styles.chip,
                { backgroundColor: colors.accentSoft, borderColor: colors.accent },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Remove filter ${chip.label}`}
            >
              <Text style={[styles.chipText, { color: colors.accent }]}>{chip.label}</Text>
              <Ionicons name="close" size={13} color={colors.accent} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }
);

ActiveFilterChips.displayName = 'ActiveFilterChips';

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: SPACING.xs,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  clearAllChip: {
    minHeight: 32,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
