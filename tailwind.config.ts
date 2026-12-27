import type { Config } from 'tailwindcss';

/**
 * Novotel Warszawa Centrum — Authoritative Architectural Design Tokens
 * Synchronized with `@theme` in `src/index.css` and novotel-standards.md Rule 2.
 */
export const NOVOTEL_TOKENS = {
  colors: {
    obsidian: {
      DEFAULT: '#090D16',
      elevated: '#0F1624',
      surface: '#141D2E',
      border: '#1E2B42',
    },
    novotelTeal: {
      DEFAULT: '#0E4D5C',
      light: '#166B7F',
      deep: '#08323D',
    },
    amberGlow: {
      DEFAULT: '#E87A3E',
      hover: '#F28E56',
      muted: '#A85324',
    },
    ink: {
      primary: '#F8FAFC',
      secondary: '#94A3B8',
      subtle: '#64748B',
    },
    glass: {
      surface: 'rgba(9, 13, 22, 0.76)',
      surfaceStrong: 'rgba(15, 22, 36, 0.88)',
      border: 'rgba(148, 163, 184, 0.16)',
      borderTeal: 'rgba(14, 77, 92, 0.55)',
      borderAmber: 'rgba(232, 122, 62, 0.48)',
      highlight: 'rgba(248, 250, 252, 0.08)',
    },
  },
  fontFamily: {
    display: ['Cormorant Garamond', 'Georgia', 'Times New Roman', 'serif'],
    sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
    mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
  },
  borderRadius: {
    architectural: '0.25rem',
    panel: '0.5rem',
    pill: '9999px',
  },
  boxShadow: {
    panel: '0 20px 50px rgba(4, 7, 13, 0.65)',
    amberGlow: '0 0 24px rgba(232, 122, 62, 0.28)',
    tealGlow: '0 0 24px rgba(14, 77, 92, 0.35)',
  },
} as const;

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: NOVOTEL_TOKENS.colors.obsidian,
        'novotel-teal': NOVOTEL_TOKENS.colors.novotelTeal,
        'amber-glow': NOVOTEL_TOKENS.colors.amberGlow,
        ink: NOVOTEL_TOKENS.colors.ink,
        glass: NOVOTEL_TOKENS.colors.glass,
      },
      fontFamily: {
        display: [...NOVOTEL_TOKENS.fontFamily.display],
        sans: [...NOVOTEL_TOKENS.fontFamily.sans],
        mono: [...NOVOTEL_TOKENS.fontFamily.mono],
      },
      borderRadius: {
        architectural: NOVOTEL_TOKENS.borderRadius.architectural,
        panel: NOVOTEL_TOKENS.borderRadius.panel,
      },
      boxShadow: {
        panel: NOVOTEL_TOKENS.boxShadow.panel,
        'amber-glow': NOVOTEL_TOKENS.boxShadow.amberGlow,
        'teal-glow': NOVOTEL_TOKENS.boxShadow.tealGlow,
      },
    },
  },
};

export default config;
