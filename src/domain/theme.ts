export type ThemePreference = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'omnistudy.theme';

export function parseThemePreference(
  value: string | null | undefined,
): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'auto') {
    return value;
  }

  return 'auto';
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }

  return systemPrefersDark ? 'dark' : 'light';
}
