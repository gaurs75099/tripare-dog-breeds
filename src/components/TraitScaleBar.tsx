import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { RADII, SPACING } from '../theme/tokens';

interface TraitScaleBarProps {
  readonly label: string;
  readonly value: number;
  readonly invertPolarity?: boolean;
}

const SEGMENTS = [1, 2, 3, 4, 5] as const;

function describeLevel(value: number, invertPolarity: boolean): string {
  if (invertPolarity) {
    if (value <= 1) return 'Minimal';
    if (value === 2) return 'Low';
    if (value === 3) return 'Moderate';
    if (value === 4) return 'High';
    return 'Very High';
  }
  if (value <= 1) return 'Very Low';
  if (value === 2) return 'Low';
  if (value === 3) return 'Moderate';
  if (value === 4) return 'High';
  return 'Very High';
}

export const TraitScaleBar: React.FC<TraitScaleBarProps> = React.memo(
  ({ label, value, invertPolarity = false }) => {
    const { colors } = useAppTheme();
    const clamped = Math.max(1, Math.min(5, Math.round(value)));
    const levelText = describeLevel(clamped, invertPolarity);

    const activeColor = invertPolarity
      ? clamped >= 4
        ? colors.warningBorder
        : colors.accent
      : clamped >= 4
        ? colors.hypoText
        : colors.accent;

    return (
      <View
        style={styles.container}
        accessibilityLabel={`${label}: ${clamped} out of 5, ${levelText}`}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
          <Text style={[styles.scoreText, { color: colors.textSecondary }]}>
            {levelText} ({clamped}/5)
          </Text>
        </View>
        <View style={styles.segmentsRow}>
          {SEGMENTS.map((segment) => {
            const filled = segment <= clamped;
            return (
              <View
                key={segment}
                style={[
                  styles.segment,
                  {
                    backgroundColor: filled ? activeColor : colors.trackBg,
                  },
                ]}
              />
            );
          })}
        </View>
      </View>
    );
  }
);

TraitScaleBar.displayName = 'TraitScaleBar';

interface ExerciseScaleBarProps {
  readonly minutes: number;
}

export const ExerciseScaleBar: React.FC<ExerciseScaleBarProps> = React.memo(
  ({ minutes }) => {
    const { colors } = useAppTheme();
    const clamped = Math.max(0, Math.min(120, Math.round(minutes)));
    const percent = Math.round((clamped / 120) * 100);

    return (
      <View
        style={styles.container}
        accessibilityLabel={`Daily exercise: ${minutes} minutes per day`}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            Daily Exercise
          </Text>
          <View style={[styles.minutesBadge, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.minutesText, { color: colors.accent }]}>
              {minutes} min/day
            </Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: colors.trackBg }]}>
          <View
            style={[
              styles.fill,
              { width: `${percent}%`, backgroundColor: colors.accent },
            ]}
          />
        </View>
        <View style={styles.scaleMarkers}>
          <Text style={[styles.markerText, { color: colors.textMuted }]}>0 min</Text>
          <Text style={[styles.markerText, { color: colors.textMuted }]}>60 min</Text>
          <Text style={[styles.markerText, { color: colors.textMuted }]}>120+ min</Text>
        </View>
      </View>
    );
  }
);

ExerciseScaleBar.displayName = 'ExerciseScaleBar';

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  scoreText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 9,
    borderRadius: RADII.pill,
  },
  track: {
    height: 10,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  scaleMarkers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  markerText: {
    fontSize: 11,
  },
  minutesBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADII.pill,
  },
  minutesText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
