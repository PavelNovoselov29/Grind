// =============================================================
//  Nativní (Capacitor) inicializace — běží JEN v mobilní appce
//  (Android/iOS), na webu/desktopu se přeskočí.
// =============================================================
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

// Hmatová odezva. navigator.vibrate na iOS vůbec neexistuje, takže v appce
// z TestFlightu bylo každé „cuknutí" (odškrtnutí série, rekord, nový rank)
// potichu. Na telefonu jde přes Capacitor Haptics, na webu se zkusí
// navigator.vibrate (Android Chrome) a jinde se to tiše přeskočí.
//   'tap'     — drobnost
//   'medium'  — odškrtnutí série (v posilovně musí být cítit přes rukavici,
//               lehké cuknutí se ztrácelo)
//   'success' — dokončený cvik, rekord, konec pauzy
//   'heavy'   — povýšení ranku
const WEB_PATTERN = { tap: 8, medium: 18, success: [12, 50, 25, 50, 50], heavy: [20, 40, 80, 40, 120] }
const IMPACT = { tap: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy }

export function haptic(kind = 'tap') {
  if (Capacitor.isNativePlatform()) {
    const p =
      kind === 'success'
        ? Haptics.notification({ type: NotificationType.Success })
        : Haptics.impact({ style: IMPACT[kind] ?? ImpactStyle.Light })
    p.catch(() => {})
    return
  }
  if (navigator.vibrate) navigator.vibrate(WEB_PATTERN[kind] ?? WEB_PATTERN.tap)
}

export function initNative() {
  if (!Capacitor.isNativePlatform()) return

  // Status bar: appka je tmavá → chceme SVĚTLÝ obsah (Style.Light = light text).
  StatusBar.setStyle({ style: Style.Light }).catch(() => {})
  // Barva pozadí status baru (jen Android; na iOS metoda chybí → spolkni chybu).
  StatusBar.setBackgroundColor({ color: '#080808' }).catch(() => {})

  // Skryj splash screen, jakmile je appka připravená.
  SplashScreen.hide().catch(() => {})

  // Android hardwarové tlačítko „zpět": vrať se v historii; na kořeni appku
  // jen minimalizuj (ne ukonči) — přirozenější chování než tvrdý exit.
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else App.minimizeApp()
  })
}
