import { describe, expect, it } from 'vitest';
import { parseThemePreference, resolveTheme } from './theme';

describe('theme', () => {
  it('reconhece preferências válidas e usa auto como padrão', () => {
    expect(parseThemePreference('auto')).toBe('auto');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference(null)).toBe('auto');
    expect(parseThemePreference(undefined)).toBe('auto');
    expect(parseThemePreference('qualquer-coisa')).toBe('auto');
  });

  it('resolve tema respeitando escolha manual ou preferência do sistema', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('auto', true)).toBe('dark');
  });
});
