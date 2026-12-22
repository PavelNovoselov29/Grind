/** @type {import('tailwindcss').Config} */
// Konfigurace Tailwindu — design tokeny systému „Iron".
// Pravidla, kdy co použít, jsou ve skillu .claude/skills/grind-design.

// Rozestupy v px, ne v rem. Kořenové písmo roste s Dynamic Type (viz
// lib/typeScale.js) a s rem by s ním rostly i okraje a výšky tlačítek —
// velké písmo by pak z obrazovky vytlačilo obsah místo toho, aby se zvětšil
// jen text. Škála designu je 4, 8, 12, 16, 24, 32, 48 (klíče 1, 2, 3, 4, 6,
// 8, 12); ostatní klíče zůstávají kvůli rozměrům prvků (w-11 = 44 px cíl
// pro palec), ne pro mezery.
const spacing = { 0: '0px', px: '1px' }
for (const k of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96]) {
  spacing[k] = `${k * 4}px`
}

const rgb = (name) => `rgb(var(--color-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    spacing,
    // Písmo: 7 stylů + dvě velikosti velké číslice. Kořen je 17 px
    // (iOS „Body"), takže 1rem = základní text a nic čitelného není pod 13 px.
    fontSize: {
      xs: ['0.765rem', { lineHeight: '1.3' }], // 13 — popisek
      sm: ['0.882rem', { lineHeight: '1.35' }], // 15 — vedlejší text
      base: ['1rem', { lineHeight: '1.4' }], // 17 — základní text
      lg: ['1.176rem', { lineHeight: '1.3' }], // 20 — nadpis oddílu
      xl: ['1.412rem', { lineHeight: '1.2' }], // 24
      '2xl': ['1.647rem', { lineHeight: '1.1' }], // 28
      '3xl': ['2rem', { lineHeight: '1' }], // 34 — nadpis obrazovky
      '4xl': ['2.47rem', { lineHeight: '1' }], // 42
      '5xl': ['3.29rem', { lineHeight: '0.95' }], // 56 — velká číslice
      '6xl': ['3.76rem', { lineHeight: '0.9' }], // 64 — největší číslice
    },
    extend: {
      colors: {
        // Barvy z CSS proměnných (src/index.css) → přepínání témat + alfa.
        bg: rgb('bg'), // pozadí obrazovky
        card: rgb('card'), // povrch (karta, řádek)
        raised: rgb('raised'), // zvednutý povrch (ovládací prvek na kartě, sheet)
        line: rgb('line'), // oddělovač, obrys
        ink: rgb('ink'), // hlavní text
        ink2: rgb('ink2'), // vedlejší text (pořád ≥ 4.5:1)
        ink3: rgb('ink3'), // jen neaktivní prvky a ikony, ne text k přečtení
        accent: rgb('accent'), // „ťukni sem" / „tohle je teď hlavní"
        accentDim: rgb('accent-dim'), // stisknutý akcent
        onAccent: rgb('on-accent'), // text na akcentu
        success: rgb('success'),
        warn: rgb('warn'),
        danger: rgb('danger'),
        pr: rgb('pr'), // osobní rekord
        gold: rgb('gold'), // XP
      },
      fontFamily: {
        // Úzké tučné číslice a nadpisy obrazovek — „ražené do kotouče".
        num: ['"Sofia Sans Extra Condensed Variable"', 'system-ui', 'sans-serif'],
      },
      // Tři poloměry: 8 (drobný prvek uvnitř), 12 (tlačítko, pole, řádek),
      // 18 (karta, sheet). Vnořený prvek má vždy menší než jeho obal.
      borderRadius: {
        DEFAULT: '8px',
        md: '8px',
        lg: '8px',
        xl: '12px',
        '2xl': '18px',
        '3xl': '18px',
      },
      // Stín jen pro to, co opravdu leží NAD stránkou (sheet, plovoucí lišta).
      // e1/e2 zůstávají jako názvy kvůli starému kódu, ale nic nekreslí.
      boxShadow: {
        e1: 'none',
        e2: 'none',
        e3: '0 -1px 0 rgb(var(--color-line)), 0 -12px 32px rgb(0 0 0 / 0.28)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(.22, 1, .36, 1)',
      },
    },
  },
  plugins: [],
}
