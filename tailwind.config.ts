import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        bar: 'var(--bg-bar)',
        ink: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        accent: 'var(--accent)',
        hairline: 'var(--hairline)',
        pressed: 'var(--surface-pressed)',
        signal: {
          red: 'var(--signal-red)',
          yellow: 'var(--signal-yellow)',
          green: 'var(--signal-green)',
        },
      },
      borderRadius: {
        group: '10px',
      },
      borderWidth: {
        hairline: '0.5px',
      },
    },
  },
  plugins: [],
};

export default config;
