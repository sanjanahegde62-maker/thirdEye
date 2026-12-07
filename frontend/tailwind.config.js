/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#0B0F17',
          900: '#111622',
          850: '#151B28',
          800: '#1A2232',
          750: '#20293B',
          700: '#263147',
        },
        border: {
          subtle: '#1E2738',
          DEFAULT: '#263147',
          strong: '#33415C',
        },
        cyber: {
          DEFAULT: '#38BDF8',
          hover: '#0EA5E9',
          muted: 'rgba(56, 189, 248, 0.12)',
          indigo: '#6366F1',
        },
        sev: {
          critical: '#EF4444',
          high: '#F97316',
          medium: '#EAB308',
          low: '#38BDF8',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px 0 rgba(0, 0, 0, 0.45)',
        elevated: '0 12px 32px -8px rgba(0, 0, 0, 0.65)',
        focus: '0 0 0 2px rgba(56, 189, 248, 0.35)',
      },
    },
  },
  plugins: [],
}
