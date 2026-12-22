import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** The two supported app palettes. Legacy selections fall back to Bio-Teal. */
export const FITNESS_THEMES = {
  ivory: {
    name: 'Bio-Teal', description: 'Performance · electric teal', dark: true,
    background: '#0A0B0E', surface: '#14171F', surfaceRaised: '#1B2029',
    text: '#F5F7FA', muted: '#AAB5C4', border: '#2B323C',
    accent: '#00F5D4', accentSoft: '#5CFFE8', accentWash: '#102D2C',
    ink: '#0A0B0E', glow: '#065B55', danger: '#FF7B7B', coral: '#FF8C6B', gold: '#D4AF37',
  },
  warmIvory: {
    name: 'Warm Ivory', description: 'Electric violet · solar coral', dark: false,
    background: '#F5F1E9', surface: '#FFFFFF', surfaceRaised: '#F0EAE1',
    text: '#25232D', muted: '#645D69', border: '#DFD5CE',
    accent: '#7255E8', accentSoft: '#8C70F1', accentWash: '#EAE3FF',
    ink: '#FFFFFF', glow: '#B8A6F7', danger: '#C84541', coral: '#FF795F', gold: '#F4C95D',
  },
} as const;

export const typography = {
  title: 'Syne_600SemiBold', score: 'SpaceGrotesk_700Bold',
  body: 'PlusJakartaSans_400Regular', bodyMedium: 'PlusJakartaSans_500Medium',
  label: 'PlusJakartaSans_600SemiBold', caption: 'PlusJakartaSans_400Regular',
} as const;

export type FitnessThemeKey = keyof typeof FITNESS_THEMES;
export type FitnessTheme = typeof FITNESS_THEMES[FitnessThemeKey];

type ThemeContextValue = {
  themeKey: FitnessThemeKey;
  setThemeKey: (key: FitnessThemeKey) => void;
  theme: FitnessTheme;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_STORAGE_KEY = 'pqfit:theme-v5';

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const [themeKey, setThemeKey] = useState<FitnessThemeKey>('ivory');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY).then(saved => {
      setThemeKey(saved === 'warmIvory' ? 'warmIvory' : 'ivory');
    }).catch(() => {}).finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(THEME_STORAGE_KEY, themeKey).catch(() => {});
  }, [themeKey, ready]);
  const value = useMemo(() => ({themeKey, setThemeKey, theme: FITNESS_THEMES[themeKey]}), [themeKey]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useFitnessTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useFitnessTheme requires ThemeProvider');
  return value;
}
