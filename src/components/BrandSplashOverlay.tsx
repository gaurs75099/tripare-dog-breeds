import { Image } from 'expo-image';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import { useBreedStore } from '../store/useBreedStore';
import { RADII, SPACING } from '../theme/tokens';

const SPLASH_LOGO = require('../../assets/icon.png') as number;

const IS_TEST_ENV =
  typeof process !== 'undefined' && Boolean(process.env?.JEST_WORKER_ID);

/**
 * High-resolution branded splash overlay that bridges native launch
 * into initial cache hydration with a smooth fade/scale transition.
 */
export const BrandSplashOverlay: React.FC = () => {
  const hydrated = useBreedStore((s) => s.hydrated);
  const { colors } = useAppTheme();

  const [minDelayPassed, setMinDelayPassed] = useState(IS_TEST_ENV);
  const [dismissed, setDismissed] = useState(IS_TEST_ENV);

  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (IS_TEST_ENV) return;

    const timer = setTimeout(() => {
      setMinDelayPassed(true);
    }, 550);

    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulse, {
          toValue: 0.35,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    pulseAnim.start();

    return () => {
      clearTimeout(timer);
      pulseAnim.stop();
    };
  }, [pulse]);

  useEffect(() => {
    if (IS_TEST_ENV || dismissed) return;
    if (!hydrated || !minDelayPassed) return;

    const exitAnim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(scale, {
        toValue: 1.04,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]);

    exitAnim.start(({ finished }) => {
      if (finished) {
        setDismissed(true);
      }
    });

    return () => {
      exitAnim.stop();
    };
  }, [hydrated, minDelayPassed, dismissed, opacity, scale]);

  if (dismissed) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          backgroundColor: colors.background,
          opacity,
          transform: [{ scale }],
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.centerCard}>
        <View
          style={[
            styles.logoShadowFrame,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Image
            source={SPLASH_LOGO}
            contentFit="cover"
            style={styles.logoImage}
          />
        </View>

        <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>
          Tripare Dog Breeds
        </Text>
        <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
          283 Breeds · Offline-First Explorer
        </Text>

        <View style={[styles.progressTrack, { backgroundColor: colors.trackBg }]}>
          <Animated.View
            style={[
              styles.progressPill,
              {
                backgroundColor: colors.accent,
                opacity: pulse,
              },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  centerCard: {
    alignItems: 'center',
    gap: SPACING.md,
  },
  logoShadowFrame: {
    width: 128,
    height: 128,
    borderRadius: 32,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    marginTop: SPACING.xs,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  brandSubtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressTrack: {
    marginTop: SPACING.sm,
    width: 112,
    height: 5,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  progressPill: {
    width: '100%',
    height: '100%',
    borderRadius: RADII.pill,
  },
});
