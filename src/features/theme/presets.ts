import type { ThemeConfig } from '@/domain/models/theme';

export const PRESET_THEMES: ThemeConfig[] = [
  {
    id: 'whatsapp-dark',
    name: 'Classic WhatsApp Dark',
    isDark: true,
    isBuiltIn: true,
    updatedAt: 0,
    tokens: {
      bg: '#0b141a',
      wallpaperTint: '#0d1921',
      sidebarBg: '#111b21',
      surfaceElevated: '#202c33',
      bubbleOut: '#005c4b',
      bubbleCard: '#202c33',
      accent: '#00a884',
      accentHover: '#06cf9c',
      textPrimary: '#e9edef',
      textMuted: '#8696a0',
      border: 'rgba(134, 150, 160, 0.18)',
    },
  },
  {
    id: 'whatsapp-light',
    name: 'Classic WhatsApp Light',
    isDark: false,
    isBuiltIn: true,
    updatedAt: 0,
    tokens: {
      bg: '#f0f2f5',
      wallpaperTint: '#efeae2',
      sidebarBg: '#ffffff',
      surfaceElevated: '#f0f2f5',
      bubbleOut: '#d9fdd3',
      bubbleCard: '#ffffff',
      accent: '#008069',
      accentHover: '#017561',
      textPrimary: '#111b21',
      textMuted: '#54656f',
      border: 'rgba(17, 27, 33, 0.12)',
    },
  },
];
