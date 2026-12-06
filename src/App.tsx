import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useAppTheme } from './hooks/useAppTheme';
import { RootNavigator } from './navigation/RootNavigator';
import { registerWebImageCacheSW } from './services/registerWebImageCacheSW';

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

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
    </>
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
