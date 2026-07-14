/** @type {import('tailwindcss').Config} */
// Konfigurace Tailwindu — kde hledat třídy (content) a naše design tokeny.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Barvy z CSS proměnných (src/index.css) → přepínání témat + alfa.
        bg: 'rgb(var(--color-bg) / <alpha-value>)',
        card: 'rgb(var(--color-card) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
        accentDim: 'rgb(var(--color-accent-dim) / <alpha-value>)',
        // Sémantické tokeny — sladěné napříč tématy, ne hardcode hex.
        gold: 'rgb(var(--color-gold) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
        pr: 'rgb(var(--color-pr) / <alpha-value>)',
      },
      // Radius tokeny (28 / 20 / 14 / 10) — jednotná škála zaoblení.
      borderRadius: {
        lg: '10px',
        xl: '14px',
        '2xl': '20px',
        '3xl': '28px',
      },
      // 3 úrovně hloubky (elevation).
      boxShadow: {
        e1: '0 1px 2px rgb(0 0 0 / 0.30), 0 10px 22px -16px rgb(0 0 0 / 0.75)',
        e2: '0 2px 8px rgb(0 0 0 / 0.35), 0 18px 38px -20px rgb(0 0 0 / 0.80)',
        e3: '0 8px 20px rgb(0 0 0 / 0.45), 0 34px 64px -24px rgb(0 0 0 / 0.90)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(.22, 1, .36, 1)',
      },
    },
  },
  plugins: [],
}
