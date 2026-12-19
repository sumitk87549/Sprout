import { getTheme, themes } from '@/theme';

describe('theme configuration', () => {
  it('uses the Sprout brand palette for light mode', () => {
    expect(themes.light.colors.background).toBe('#F6F8F3');
    expect(themes.light.colors.surface).toBe('#FFFFFF');
    expect(themes.light.colors.primary).toBe('#24523B');
    expect(themes.light.colors.primarySoft).toBe('#E7F0E7');
    expect(themes.light.colors.accent).toBe('#B9DC91');
    expect(themes.light.colors.text).toBe('#26352B');
    expect(themes.light.colors.textSecondary).toBe('#849186');
    expect(themes.light.colors.border).toBe('#E6EBE3');
  });

  it('defines distinct light and dark semantic colors', () => {
    expect(themes.light.colors.background).not.toBe(themes.dark.colors.background);
    expect(themes.light.colors.surface).not.toBe(themes.dark.colors.surface);
    expect(themes.light.colors.accent).not.toBe(themes.dark.colors.primary);
    expect(themes.light.colors.text).not.toBe(themes.dark.colors.text);
  });

  it('shares spacing, radius, typography, and shadow tokens across themes', () => {
    expect(themes.light.spacing).toEqual(themes.dark.spacing);
    expect(themes.light.radius).toEqual(themes.dark.radius);
    expect(themes.light.typography).toEqual(themes.dark.typography);
    expect(themes.light.shadows).toEqual(themes.dark.shadows);
  });

  it('includes display and metric typography tokens', () => {
    expect(themes.light.typography.display.fontSize).toBeGreaterThan(
      themes.light.typography.largeTitle.fontSize,
    );
    expect(themes.light.typography.metric.fontSize).toBeGreaterThan(
      themes.light.typography.title.fontSize,
    );
  });

  it('falls back to the light theme when the system scheme is unavailable', () => {
    expect(getTheme(null)).toBe(themes.light);
    expect(getTheme(undefined)).toBe(themes.light);
  });

  it('returns the requested theme for explicit color schemes', () => {
    expect(getTheme('light')).toBe(themes.light);
    expect(getTheme('dark')).toBe(themes.dark);
  });
});
