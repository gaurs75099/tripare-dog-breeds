export interface AppThemeColors {
  readonly isDark: boolean;
  readonly background: string;
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly surfaceMuted: string;
  readonly border: string;
  readonly borderSubtle: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly accent: string;
  readonly accentSoft: string;
  readonly accentText: string;
  readonly hypoBg: string;
  readonly hypoText: string;
  readonly groupBg: string;
  readonly groupText: string;
  readonly warningBg: string;
  readonly warningBorder: string;
  readonly warningText: string;
  readonly errorBg: string;
  readonly errorBorder: string;
  readonly errorText: string;
  readonly infoBg: string;
  readonly infoBorder: string;
  readonly infoText: string;
  readonly trackBg: string;
  readonly overlayScrim: string;
  readonly headerStickyBg: string;
}

export const LIGHT_COLORS: AppThemeColors = {
  isDark: false,
  background: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EFECE6',
  border: '#E2DDD3',
  borderSubtle: '#ECE8DF',
  textPrimary: '#1A1816',
  textSecondary: '#4E4A44',
  textMuted: '#757068',
  accent: '#C85A17',
  accentSoft: '#FCECE2',
  accentText: '#FFFFFF',
  hypoBg: '#E3F5EC',
  hypoText: '#116B45',
  groupBg: '#EBF0FA',
  groupText: '#2A4D8F',
  warningBg: '#FEF3C7',
  warningBorder: '#F59E0B',
  warningText: '#92400E',
  errorBg: '#FEE2E2',
  errorBorder: '#EF4444',
  errorText: '#991B1B',
  infoBg: '#E0F2FE',
  infoBorder: '#0284C7',
  infoText: '#075985',
  trackBg: '#E6E1D8',
  overlayScrim: 'rgba(18, 16, 14, 0.58)',
  headerStickyBg: '#F0ECE4',
};

export const DARK_COLORS: AppThemeColors = {
  isDark: true,
  background: '#111317',
  surface: '#1A1D24',
  surfaceElevated: '#222630',
  surfaceMuted: '#262B36',
  border: '#2F3542',
  borderSubtle: '#252A34',
  textPrimary: '#F3F4F6',
  textSecondary: '#C2C7D0',
  textMuted: '#8D95A5',
  accent: '#F0833E',
  accentSoft: '#3A2418',
  accentText: '#111317',
  hypoBg: '#123627',
  hypoText: '#5CE0A4',
  groupBg: '#1E2A40',
  groupText: '#93B8FA',
  warningBg: '#3B2B12',
  warningBorder: '#D97706',
  warningText: '#FCD34D',
  errorBg: '#3D1A1C',
  errorBorder: '#DC2626',
  errorText: '#FCA5A5',
  infoBg: '#132C3F',
  infoBorder: '#38BDF8',
  infoText: '#7DD3FC',
  trackBg: '#2C323F',
  overlayScrim: 'rgba(0, 0, 0, 0.72)',
  headerStickyBg: '#171A21',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;
