import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationOptions,
} from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { useAppTheme } from '../hooks/useAppTheme';
import { BreedDetailScreen } from '../screens/BreedDetailScreen';
import { BreedListScreen } from '../screens/BreedListScreen';
import type { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { colors, isDark } = useAppTheme();

  const navTheme = useMemo(
    () =>
      isDark
        ? {
            ...DarkTheme,
            colors: {
              ...DarkTheme.colors,
              background: colors.background,
              card: colors.surface,
              text: colors.textPrimary,
              border: colors.border,
              primary: colors.accent,
            },
          }
        : {
            ...DefaultTheme,
            colors: {
              ...DefaultTheme.colors,
              background: colors.background,
              card: colors.surface,
              text: colors.textPrimary,
              border: colors.border,
              primary: colors.accent,
            },
          },
    [isDark, colors.background, colors.surface, colors.textPrimary, colors.border, colors.accent]
  );

  const screenOptions = useMemo<NativeStackNavigationOptions>(
    () => ({
      headerShown: false,
      animation: 'slide_from_right',
      animationDuration: 240,
      gestureEnabled: true,
      fullScreenGestureEnabled: true,
      contentStyle: { backgroundColor: colors.background },
    }),
    [colors.background]
  );

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        initialRouteName="BreedList"
        screenOptions={screenOptions}
      >
        <Stack.Screen name="BreedList" component={BreedListScreen} />
        <Stack.Screen name="BreedDetail" component={BreedDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
