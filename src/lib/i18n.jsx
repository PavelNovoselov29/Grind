// =============================================================
//  I18N — vícejazyčnost (EN default + CS + RU).
//  Řetězce jsou v DICT podle klíčů; komponenty čtou přes useI18n().t.
//  Volba jazyka se ukládá do localStorage a přežije obnovení.
//  Přidání jazyka = přidat záznam do LANGS + sloupec do DICT.
// =============================================================
import { createContext, useContext, useState, useCallback } from 'react'

export const LANGS = [
  { id: 'en', name: 'English', flag: '🇬🇧' },
  { id: 'cs', name: 'Čeština', flag: '🇨🇿' },
  { id: 'ru', name: 'Русский', flag: '🇷🇺' },
]

const STORAGE_KEY = 'grind_lang'

// Appka je zatím JEN anglicky — vždy vracíme 'en', i kdyby měl někdo
// uložený starší jazyk (jinak by 3 i18n obrazovky svítily česky).
export function getSavedLang() {
  return 'en'
}
function saveLang(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* localStorage nedostupné */
  }
}

// Překladový slovník. Klíč → { en, cs, ru }. Doplňuje se po obrazovkách.
export const DICT = {
  // ---- Rozcestník (Home) ----
  'home.tagline': {
    en: 'Log hard. Climb the ranks.',
    cs: 'Makej. Zapisuj. Stoupej v rankách.',
    ru: 'Тренируйся. Записывай. Расти в рангах.',
  },
  'home.training': { en: 'Training', cs: 'Trénink', ru: 'Тренировка' },
  'home.training.sub': {
    en: 'Routines, ranks, XP and start a workout',
    cs: 'Rutiny, ranky, XP a start tréninku',
    ru: 'Рутины, ранги, XP и старт тренировки',
  },
  'home.nutrition': { en: 'Nutrition', cs: 'Výživa', ru: 'Питание' },
  'home.nutrition.sub': {
    en: 'Calories, macros and daily food log',
    cs: 'Kalorie, makra a denní log jídla',
    ru: 'Калории, макросы и дневник питания',
  },

  // ---- Spodní navigace ----
  'nav.home': { en: 'Home', cs: 'Domů', ru: 'Главная' },
  'nav.history': { en: 'History', cs: 'Historie', ru: 'История' },
  'nav.stats': { en: 'Stats', cs: 'Statistiky', ru: 'Статистика' },
  'nav.profile': { en: 'Profile', cs: 'Profil', ru: 'Профиль' },
  'nav.startWorkout': {
    en: 'Start workout',
    cs: 'Začít trénink',
    ru: 'Начать тренировку',
  },

  // ---- Nastavení (Settings) ----
  'settings.language': { en: 'Language', cs: 'Jazyk', ru: 'Язык' },
  'settings.title': { en: 'Settings', cs: 'Nastavení', ru: 'Настройки' },
  'common.back': { en: 'Back', cs: 'zpět', ru: 'назад' },
  'settings.appearance': {
    en: 'Appearance (theme)',
    cs: 'Vzhled (téma)',
    ru: 'Оформление (тема)',
  },
  'settings.theme.note': {
    en: 'Rank colors (bronze, gold, diamond…) stay the same across all themes — they’re the one bold accent.',
    cs: 'Barvy ranků (bronz, zlato, diamant…) zůstávají ve všech tématech — slouží jako jediné výrazné akcenty.',
    ru: 'Цвета рангов (бронза, золото, алмаз…) одинаковы во всех темах — это единственный яркий акцент.',
  },
  'settings.export': { en: 'Export data', cs: 'Export dat', ru: 'Экспорт данных' },
  'settings.export.all': { en: 'All (JSON)', cs: 'Vše (JSON)', ru: 'Всё (JSON)' },
  'settings.export.workouts': {
    en: 'Workouts (CSV)',
    cs: 'Tréninky (CSV)',
    ru: 'Тренировки (CSV)',
  },
  'settings.export.note': {
    en: 'Downloads your data to a file. JSON = full backup (workouts, weight, measurements), CSV = workouts by set (for Excel).',
    cs: 'Stáhne tvá data do souboru. JSON = kompletní záloha (tréninky, váha, míry), CSV = tréninky po sériích (pro Excel).',
    ru: 'Скачивает твои данные в файл. JSON = полный бэкап (тренировки, вес, замеры), CSV = тренировки по подходам (для Excel).',
  },
}

// Přeloží klíč do daného jazyka; fallback EN → klíč. Podpora {var} interpolace.
export function translate(lang, key, vars) {
  const entry = DICT[key]
  let str = entry ? entry[lang] ?? entry.en ?? key : key
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v))
    }
  }
  return str
}

const I18nContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: (key) => key,
})

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(getSavedLang)
  const setLang = useCallback((id) => {
    setLangState(id)
    saveLang(id)
    document.documentElement.setAttribute('lang', id)
  }, [])
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang])
  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(I18nContext)
}
