import { useColorScheme, type ColorSchemeName } from 'react-native';

import type { Theme, ThemeName, ThemeTypography } from '@/types';

const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
  full: 9999,
} as const;

const typography: ThemeTypography = {
  display: { fontSize: 56, lineHeight: 64, fontWeight: '700', letterSpacing: -1 },
  largeTitle: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.5 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0.2 },
  metric: { fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -0.5 },
};

const shadows = {
  card: '0 1px 2px rgba(38, 53, 43, 0.05)',
  raised: '0 8px 24px rgba(38, 53, 43, 0.08)',
} as const;

export const themes: Record<ThemeName, Theme> = {
  light: {
    colors: {
      background: '#F6F8F3',
      surface: '#FFFFFF',
      primary: '#24523B',
      primarySoft: '#E7F0E7',
      accent: '#B9DC91',
      onPrimary: '#FFFFFF',
      onAccent: '#26352B',
      text: '#26352B',
      textSecondary: '#849186',
      border: '#E6EBE3',
    },
    spacing,
    radius,
    typography,
    shadows,
  },
  dark: {
    colors: {
      background: '#0F1512',
      surface: '#18211B',
      primary: '#8BCB9B',
      primarySoft: '#203327',
      accent: '#B9DC91',
      onPrimary: '#0F1512',
      onAccent: '#101510',
      text: '#F1F5EF',
      textSecondary: '#9AA79D',
      border: '#2A362E',
    },
    spacing,
    radius,
    typography,
    shadows,
  },
};

export function getTheme(colorScheme: ColorSchemeName | null | undefined): Theme {
  return themes[colorScheme === 'dark' ? 'dark' : 'light'];
}

export function useTheme(): Theme {
  return getTheme(useColorScheme());
}
