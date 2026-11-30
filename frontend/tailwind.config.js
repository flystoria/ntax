/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        muted: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground) / <alpha-value>)',
        },
        card: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--foreground) / <alpha-value>)',
        },
        border: 'hsl(var(--border) / <alpha-value>)',
        'hero-subtitle': 'hsl(var(--hero-subtitle) / <alpha-value>)',
        acorns: {
          green: '#74C947',
          dark: '#111111',
          gray: '#F5F5F5',
          text: '#1C1C1E',
          subtext: '#8E8E93',
        }
      },
      fontFamily: {
        sans: ['"Helvetica Regular"', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        manrope: ['"Manrope"', 'sans-serif'],
        italiana: ['"Italiana"', 'serif'],
        marck: ['"Marck Script"', 'cursive'],
      }
    },
  },
  plugins: [],
}
