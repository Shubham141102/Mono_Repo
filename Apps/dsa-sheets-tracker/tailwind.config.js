/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        side: token('side'),
        surface: token('surface'),
        inset: token('inset'),
        line: token('line'),
        fg: token('fg'),
        strong: token('strong'),
        muted: token('muted'),
        track: token('track'),
        accent: token('accent'),
        'accent-soft': token('accent-soft'),
        'accent-line': token('accent-line'),
        easy: token('easy'),
        medium: token('medium'),
        hard: token('hard'),
        done: token('done')
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace'
        ]
      }
    }
  },
  plugins: []
};
