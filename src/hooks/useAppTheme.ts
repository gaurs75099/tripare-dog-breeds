import { useColorScheme } from 'react-native';
import { useBreedStore } from '../store/useBreedStore';
import { DARK_COLORS, LIGHT_COLORS, type AppThemeColors } from '../theme/tokens';

export function useAppTheme(): {
  readonly colors: AppThemeColors;
  readonly isDark: boolean;
  readonly toggleTheme: () => void;
} {
  const systemScheme = useColorScheme();
  const themePreference = useBreedStore((s) => s.themePreference);
  const setThemePreference = useBreedStore((s) => s.setThemePreference);

  const isDark =
    themePreference === 'dark' ||
    (themePreference === 'system' && systemScheme === 'dark');

  const toggleTheme = (): void => {
    setThemePreference(isDark ? 'light' : 'dark');
  };

  return {
    colors: isDark ? DARK_COLORS : LIGHT_COLORS,
    isDark,
    toggleTheme,
  };
}
