import type { Config } from 'tailwindcss'
import animatePlugin from 'tailwindcss-animate'
import defaultTheme from 'tailwindcss/defaultTheme'

const config: Config = {
  darkMode: 'class',
  content: ['./src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--color-bg)',
        foreground: 'var(--color-fg)',
        muted: 'var(--color-muted)',
        'muted-foreground': 'var(--color-muted-fg)',
        accent: {
          DEFAULT: 'var(--color-accent)',
          secondary: 'var(--color-accent-2)',
          red: 'var(--color-accent-red)',
        },
        border: 'var(--color-border)',
        card: 'var(--color-card)',
        ring: 'var(--color-ring)',
        // 暗色 tokens 直接引用变量，亮色/暗色通过 CSS 变量切换
        'dark-bg': 'var(--color-dark-bg)',
        'dark-card': 'var(--color-dark-card)',
        'dark-fg': 'var(--color-dark-fg)',
        'dark-muted': 'var(--color-dark-muted)',
        'dark-muted-fg': 'var(--color-dark-muted-fg)',
        'dark-border': 'var(--color-dark-border)',
        'dark-accent': 'var(--color-dark-accent)',
        'dark-accent-red': 'var(--color-dark-accent-red)',
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Source Han Serif SC"', ...defaultTheme.fontFamily.serif],
        display: ['"Libre Baskerville"', '"Baskerville"', ...defaultTheme.fontFamily.serif],
      },
      fontSize: {
        hero: ['4.5rem', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
        h1: ['2.5rem', { lineHeight: '1.3', letterSpacing: '-0.01em' }],
        h2: ['1.75rem', { lineHeight: '1.4' }],
        h3: ['1.25rem', { lineHeight: '1.5' }],
        body: ['1rem', { lineHeight: '1.7', letterSpacing: '0.01em' }],
        'body-sm': ['0.875rem', { lineHeight: '1.6', letterSpacing: '0.01em' }],
        caption: ['0.75rem', { lineHeight: '1.5', letterSpacing: '0.02em' }],
      },
      borderRadius: {
        DEFAULT: '0.375rem',
        lg: '0.5rem',
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgb(0 0 0 / 0.03)',
        lg: '0 4px 24px -4px rgb(0 0 0 / 0.08)',
      },
      maxWidth: {
        '5xl': '64rem',
        '6xl': '72rem',
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
      transitionTimingFunction: {
        DEFAULT: 'ease-out',
      },
    },
  },
  plugins: [animatePlugin],
}

export default config
