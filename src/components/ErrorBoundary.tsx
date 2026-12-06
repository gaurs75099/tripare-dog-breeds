import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DARK_COLORS, LIGHT_COLORS, RADII, SPACING } from '../theme/tokens';

interface ErrorBoundaryProps {
  readonly featureName: string;
  readonly isDark?: boolean;
  readonly children: React.ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.featureName}]`, error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const colors = this.props.isDark ? DARK_COLORS : LIGHT_COLORS;

    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.errorBg,
            borderColor: colors.errorBorder,
          },
        ]}
        accessibilityRole="alert"
      >
        <Ionicons name="warning-outline" size={28} color={colors.errorText} />
        <Text style={[styles.title, { color: colors.errorText }]}>
          {this.props.featureName} ran into a problem
        </Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {this.state.errorMessage}
        </Text>
        <Pressable
          onPress={this.handleReset}
          style={({ pressed }) => [
            styles.retryButton,
            { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Retry ${this.props.featureName}`}
        >
          <Text style={[styles.retryText, { color: colors.accentText }]}>Try Again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    margin: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryButton: {
    marginTop: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
