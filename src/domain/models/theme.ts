import { z } from 'zod';

export const ThemeTokensSchema = z.object({
  bg: z.string().min(1),
  wallpaperTint: z.string().min(1),
  sidebarBg: z.string().min(1),
  surfaceElevated: z.string().min(1),
  bubbleOut: z.string().min(1),
  bubbleCard: z.string().min(1),
  accent: z.string().min(1),
  accentHover: z.string().min(1),
  textPrimary: z.string().min(1),
  textMuted: z.string().min(1),
  border: z.string().min(1),
});

export type ThemeTokens = z.infer<typeof ThemeTokensSchema>;

export const ThemeConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(48),
  isDark: z.boolean(),
  isBuiltIn: z.boolean().default(false),
  tokens: ThemeTokensSchema,
  wallpaperImage: z.string().nullable().optional(),
  updatedAt: z.number().int().nonnegative(),
});

export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;
