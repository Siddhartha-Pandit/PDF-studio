import { z } from 'zod';

export const ThemePreferenceSchema = z.enum(['light', 'dark', 'system']);
export const ResolvedThemeSchema = z.enum(['light', 'dark']);

export const ThemeStateSchema = z.object({
  preference: ThemePreferenceSchema,
  resolvedTheme: ResolvedThemeSchema,
});

export const SetThemeInputSchema = z.object({
  preference: ThemePreferenceSchema,
});

export type ThemeStatePayload = z.infer<typeof ThemeStateSchema>;
export type SetThemeInput = z.infer<typeof SetThemeInputSchema>;
