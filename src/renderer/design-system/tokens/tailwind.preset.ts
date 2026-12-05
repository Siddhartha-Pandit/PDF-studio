import type { Config } from 'tailwindcss';

export const pdfStudioPreset: Partial<Config> = {
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      accent: 'var(--color-accent)',
      'accent-hover': 'var(--color-accent-hover)',
      'accent-subtle': 'var(--color-accent-subtle)',
    },
    backgroundColor: {
      transparent: 'transparent',
      current: 'currentColor',
      app: 'var(--color-bg-app)',
      panel: 'var(--color-bg-panel)',
      surface: 'var(--color-bg-surface)',
      hover: 'var(--color-bg-hover)',
      canvas: 'var(--color-bg-canvas)',
      page: 'var(--color-page)',
      accent: 'var(--color-accent)',
      'accent-hover': 'var(--color-accent-hover)',
      'accent-subtle': 'var(--color-accent-subtle)',
    },
    textColor: {
      transparent: 'transparent',
      current: 'currentColor',
      primary: 'var(--color-text-primary)',
      secondary: 'var(--color-text-secondary)',
      muted: 'var(--color-text-muted)',
      accent: 'var(--color-accent)',
      'on-accent': 'var(--color-accent-fg)',
    },
    borderColor: {
      transparent: 'transparent',
      current: 'currentColor',
      default: 'var(--color-border)',
      strong: 'var(--color-border-strong)',
      accent: 'var(--color-accent)',
    },
    ringColor: {
      transparent: 'transparent',
      current: 'currentColor',
      focus: 'var(--color-focus-ring)',
      accent: 'var(--color-accent)',
      default: 'var(--color-border)',
      strong: 'var(--color-border-strong)',
    },
    ringOffsetColor: {
      app: 'var(--color-bg-app)',
      panel: 'var(--color-bg-panel)',
      surface: 'var(--color-bg-surface)',
    },
    outlineColor: {
      focus: 'var(--color-focus-ring)',
      strong: 'var(--color-border-strong)',
    },
    divideColor: {
      default: 'var(--color-border)',
      strong: 'var(--color-border-strong)',
    },
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        sm: ['13px', { lineHeight: '18px' }],
        base: ['14px', { lineHeight: '20px' }],
        md: ['16px', { lineHeight: '22px' }],
        lg: ['20px', { lineHeight: '28px' }],
        xl: ['24px', { lineHeight: '32px' }],
      },
      borderRadius: {
        control: '6px',
        panel: '10px',
      },
      boxShadow: {
        elevated: 'var(--shadow-elevated)',
        none: 'none',
      },
    },
  },
};
