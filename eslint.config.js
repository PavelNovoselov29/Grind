import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

// Projekt má dva světy a každý potřebuje jiná pravidla:
//   • src/**            — React v prohlížeči (window, document, fetch…)
//   • server, konfigy   — Node (process, __dirname…)
// Dokud platila jen browserová sada, hlásil lint u serveru a vite.configu
// „'process' is not defined" — tedy chybu tam, kde žádná není.
export default defineConfig([
  globalIgnores(['dist', 'android', 'ios', 'server/node_modules']),

  // ---- Appka (prohlížeč + React) ----
  {
    files: ['src/**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },

  // ---- Server a nástroje (Node) ----
  // Bez React pluginů — v Node souborech nemají co hlídat.
  {
    files: [
      'server/**/*.{js,mjs}',
      'scripts/**/*.{js,mjs}',
      'store/**/*.{js,mjs}',
      'design-grind/**/*.{js,mjs}',
      '*.config.js',
      'vite.config.js',
    ],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: globals.node,
      sourceType: 'module',
    },
    rules: {
      // Podtržítko = „vím o něm, ale nepoužívám ho". V Expressu to není
      // kosmetika: obsluhu chyb pozná podle POČTU parametrů (musí být 4),
      // takže `_next` tam být musí, i když se nikdy nezavolá. Smazat ho
      // = z obsluhy chyb se tiše stane obyčejný middleware.
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    },
  },
])
