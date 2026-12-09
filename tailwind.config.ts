import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        crimson: {
          DEFAULT: '#DF2531',
          65: 'rgba(223, 37, 49, 0.65)',
          45: 'rgba(223, 37, 49, 0.45)',
          dark: '#8F161E',
        },
        obsidian: {
          DEFAULT: '#000000',
          900: '#0A0A0A',
          800: '#121212',
          700: '#1A1A1A',
          600: '#262626',
        },
      },
      fontFamily: {
        brand: ['"Mokoto"', '"Orbitron"', 'sans-serif'],
        display: ['"Anton"', '"Oswald"', 'sans-serif'],
        sans: ['"Open Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        crimson: '0 0 0 1px rgba(223, 37, 49, 0.65), 0 12px 32px -12px rgba(223, 37, 49, 0.45)',
      },
    },
  },
  plugins: [],
} satisfies Config;
