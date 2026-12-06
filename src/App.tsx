import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandSplashOverlay } from './components/BrandSplashOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useAppTheme } from './hooks/useAppTheme';
import { RootNavigator } from './navigation/RootNavigator';
import { registerWebImageCacheSW } from './services/registerWebImageCacheSW';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore on web or environments without native splash screen support
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 30,
      refetchOnReconnect: true,
    },
  },
});

const AppShell: React.FC = () => {
  const { isDark } = useAppTheme();

  useEffect(() => {
    registerWebImageCacheSW();
  }, []);

  const handleLayoutRoot = useCallback(() => {
    void SplashScreen.hideAsync().catch(() => {
      // Safe no-op on web/unsupported environments
    });
  }, []);

  return (
    <View style={styles.root} onLayout={handleLayoutRoot}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
      <BrandSplashOverlay />
    </View>
  );
};

export default function App(): React.ReactElement {
  return (
    <SafeAreaProvider>
      <ErrorBoundary featureName="Tripare Dog Breeds">
        <QueryClientProvider client={queryClient}>
          <AppShell />
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
