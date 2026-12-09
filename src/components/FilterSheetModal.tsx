import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "../hooks/useAppTheme";
import { matchesBreedFilters } from "../services/breedFilterEngine";
import { RADII, SPACING } from "../theme/tokens";
import type {
  BreedGroup,
  BreedListSummary,
  CoatFilterOption,
  SizeBand,
} from "../types/breed";
import {
  INITIAL_FILTER_STATE,
  type BreedSortOrder,
  type FilterState,
  type HypoallergenicFilter,
  type TraitFilterKey,
} from "../types/filter";

interface FilterSheetModalProps {
  readonly visible: boolean;
  readonly currentFilters: FilterState;
  readonly groups: readonly BreedGroup[];
  readonly summaries: readonly BreedListSummary[];
  readonly onApply: (next: FilterState) => void;
  readonly onClose: () => void;
}

const SIZE_OPTIONS: readonly {
  value: SizeBand;
  label: string;
  hint: string;
}[] = [
  { value: "small", label: "Small", hint: "< 10 kg" },
  { value: "medium", label: "Medium", hint: "10–25 kg" },
  { value: "large", label: "Large", hint: "25–45 kg" },
  { value: "giant", label: "Giant", hint: "45+ kg" },
];

const COAT_OPTIONS: readonly { value: CoatFilterOption; label: string }[] = [
  { value: "short", label: "Short" },
  { value: "medium", label: "Medium" },
  { value: "long", label: "Long" },
  { value: "wire", label: "Wire" },
];

const HYPO_OPTIONS: readonly { value: HypoallergenicFilter; label: string }[] =
  [
    { value: "any", label: "Any" },
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ];

const SORT_OPTIONS: readonly { value: BreedSortOrder; label: string }[] = [
  { value: "asc", label: "A – Z" },
  { value: "desc", label: "Z – A" },
];

const TRAIT_OPTIONS: readonly { key: TraitFilterKey; label: string }[] = [
  { key: "goodWithChildren", label: "Good with Children" },
  { key: "goodWithDogs", label: "Good with Dogs" },
  { key: "goodWithStrangers", label: "Good with Strangers" },
  { key: "apartmentFriendly", label: "Apartment Friendly" },
  { key: "trainability", label: "Trainability" },
];

const SCORE_STEPS: readonly number[] = [1, 2, 3, 4, 5];

function toggleArrayItem<T>(list: readonly T[], value: T): readonly T[] {
  return list.includes(value)
    ? list.filter((x) => x !== value)
    : [...list, value];
}

export const FilterSheetModal: React.FC<FilterSheetModalProps> = ({
  visible,
  currentFilters,
  groups,
  summaries,
  onApply,
  onClose,
}) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [draft, setDraft] = useState<FilterState>(currentFilters);

  useEffect(() => {
    if (visible) {
      setDraft(currentFilters);
    }
  }, [visible, currentFilters]);

  const previewCount = useMemo(() => {
    let count = 0;
    for (const s of summaries) {
      if (matchesBreedFilters(s, draft).matched) count += 1;
    }
    return count;
  }, [summaries, draft]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlayScrim }]}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              maxHeight: Math.round(height * 0.88),
              paddingBottom: Math.max(insets.bottom, SPACING.lg),
            },
          ]}
        >
          <View
            style={[styles.header, { borderBottomColor: colors.borderSubtle }]}
          >
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              Filter Breeds
            </Text>
            <View style={styles.headerActions}>
              <Pressable
                onPress={() =>
                  setDraft({
                    ...INITIAL_FILTER_STATE,
                    searchQuery: draft.searchQuery,
                  })
                }
                style={styles.resetButton}
                accessibilityRole="button"
                accessibilityLabel="Reset all filter selections"
              >
                <Text style={[styles.resetText, { color: colors.accent }]}>
                  Reset
                </Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Close filters"
              >
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Breed Groups */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Breed Group
            </Text>
            <View style={styles.chipGrid}>
              {groups.map((group) => {
                const selected = draft.groupIds.includes(group.id);
                return (
                  <Pressable
                    key={group.id}
                    onPress={() =>
                      setDraft((prev) => ({
                        ...prev,
                        groupIds: toggleArrayItem(prev.groupIds, group.id),
                      }))
                    }
                    style={[
                      styles.pill,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : colors.surfaceMuted,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: selected
                            ? colors.accentText
                            : colors.textPrimary,
                        },
                      ]}
                    >
                      {group.name.replace(" Group", "")}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Size Band */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Size Band
            </Text>
            <View style={styles.chipGrid}>
              {SIZE_OPTIONS.map((opt) => {
                const selected = draft.sizeBands.includes(opt.value);
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() =>
                      setDraft((prev) => ({
                        ...prev,
                        sizeBands: toggleArrayItem(prev.sizeBands, opt.value),
                      }))
                    }
                    style={[
                      styles.pill,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : colors.surfaceMuted,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: selected
                            ? colors.accentText
                            : colors.textPrimary,
                        },
                      ]}
                    >
                      {opt.label} ({opt.hint})
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Coat Length / Type */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Coat
            </Text>
            <View style={styles.chipGrid}>
              {COAT_OPTIONS.map((opt) => {
                const selected = draft.coatOptions.includes(opt.value);
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() =>
                      setDraft((prev) => ({
                        ...prev,
                        coatOptions: toggleArrayItem(
                          prev.coatOptions,
                          opt.value,
                        ),
                      }))
                    }
                    style={[
                      styles.pill,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : colors.surfaceMuted,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: selected
                            ? colors.accentText
                            : colors.textPrimary,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Hypoallergenic */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Hypoallergenic
            </Text>
            <View style={styles.chipGrid}>
              {HYPO_OPTIONS.map((opt) => {
                const selected = draft.hypoallergenic === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() =>
                      setDraft((prev) => ({
                        ...prev,
                        hypoallergenic: opt.value,
                      }))
                    }
                    style={[
                      styles.pill,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : colors.surfaceMuted,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: selected
                            ? colors.accentText
                            : colors.textPrimary,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {/* Sort Order */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Sort Order
            </Text>
            <View style={styles.chipGrid}>
              {SORT_OPTIONS.map((opt) => {
                const selected = draft.sortOrder === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() =>
                      setDraft((prev) => ({
                        ...prev,
                        sortOrder: opt.value,
                      }))
                    }
                    style={[
                      styles.pill,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : colors.surfaceMuted,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: selected
                            ? colors.accentText
                            : colors.textPrimary,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Trait Minimum Thresholds */}
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>
              Minimum Trait Scores (1–5)
            </Text>
            <View style={styles.traitsList}>
              {TRAIT_OPTIONS.map((trait) => {
                const activeMin = draft.traitThresholds[trait.key] ?? 1;
                return (
                  <View
                    key={trait.key}
                    style={[
                      styles.traitRow,
                      { borderBottomColor: colors.borderSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        styles.traitLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {trait.label}
                    </Text>
                    <View style={styles.stepRow}>
                      {SCORE_STEPS.map((score) => {
                        const selected = activeMin === score;
                        return (
                          <Pressable
                            key={score}
                            onPress={() =>
                              setDraft((prev) => {
                                const next = { ...prev.traitThresholds };
                                if (score <= 1) {
                                  delete next[trait.key];
                                } else {
                                  next[trait.key] = score;
                                }
                                return { ...prev, traitThresholds: next };
                              })
                            }
                            style={[
                              styles.stepBtn,
                              {
                                backgroundColor: selected
                                  ? colors.accent
                                  : colors.surfaceMuted,
                                borderColor: selected
                                  ? colors.accent
                                  : colors.border,
                              },
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`${trait.label} minimum ${score === 1 ? "Any" : `${score} plus`}`}
                          >
                            <Text
                              style={[
                                styles.stepText,
                                {
                                  color: selected
                                    ? colors.accentText
                                    : colors.textPrimary,
                                },
                              ]}
                            >
                              {score === 1 ? "Any" : `${score}+`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View
            style={[styles.footer, { borderTopColor: colors.borderSubtle }]}
          >
            <Pressable
              onPress={() => {
                onApply(draft);
                onClose();
              }}
              style={({ pressed }) => [
                styles.applyBtn,
                { backgroundColor: colors.accent, opacity: pressed ? 0.9 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Show ${previewCount} matching breeds`}
              testID="apply-filters-button"
            >
              <Text style={[styles.applyText, { color: colors.accentText }]}>
                Show {previewCount} {previewCount === 1 ? "Breed" : "Breeds"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  resetButton: {
    minHeight: 36,
    paddingHorizontal: SPACING.sm,
    justifyContent: "center",
  },
  resetText: {
    fontSize: 14,
    fontWeight: "700",
  },
  closeButton: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xl,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  pill: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    justifyContent: "center",
  },
  pillText: {
    fontSize: 13,
    fontWeight: "600",
  },
  traitsList: {
    gap: SPACING.sm,
  },
  traitRow: {
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    gap: SPACING.xs,
  },
  traitLabel: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  stepRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
  },
  stepBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  footer: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  applyBtn: {
    minHeight: 48,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: {
    fontSize: 15.5,
    fontWeight: "800",
  },
});
