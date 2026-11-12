// Stav průvodce appkou (components/Tutorial.jsx). Žije mimo komponentu,
// protože ho volá i Onboarding a Nastavení — a soubor s komponentou smí
// exportovat jen komponenty, jinak se rozbije Fast Refresh.
export const TUTORIAL_KEY = 'grind_tutorial_'
// localStorage sám překreslení nevyvolá, proto událost: Onboarding (dokončení)
// a Nastavení (pustit znovu) jí dají průvodci vědět, ať stav přečte znovu.
export const TUTORIAL_EVENT = 'grind:tutorial'

/** Pustí průvodce znovu (tlačítko v Nastavení). */
export function replayTutorial(userId) {
  try {
    localStorage.removeItem(TUTORIAL_KEY + userId)
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(TUTORIAL_EVENT))
}

/** Onboarding skončil — průvodce může nastoupit. */
export function notifyOnboarded() {
  window.dispatchEvent(new Event(TUTORIAL_EVENT))
}
