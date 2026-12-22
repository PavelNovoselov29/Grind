// =============================================================
//  Nativní (Capacitor) inicializace — běží JEN v mobilní appce
//  (Android/iOS), na webu/desktopu se přeskočí.
// =============================================================
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { THEME_EVENT, isLightTheme } from './theme'

// Hmatová odezva. navigator.vibrate na iOS vůbec neexistuje, takže v appce
// z TestFlightu bylo každé „cuknutí" (odškrtnutí série, rekord, nový rank)
// potichu. Na telefonu jde přes Capacitor Haptics, na webu se zkusí
// navigator.vibrate (Android Chrome) a jinde se to tiše přeskočí.
//   'tap'     — krok váhy / opakování (lehké, dá se mačkat rychle za sebou)
//   'medium'  — zapsaná série (v posilovně musí být cítit přes rukavici,
//               lehké cuknutí se ztrácelo)
//   'success' — dokončený cvik
//   'record'  — osobní rekord: jiný rytmus než cokoli jiného, ať se pozná
//               i s telefonem v kapse
//   'warning' — konec pauzy
//   'heavy'   — povýšení ranku
const WEB_PATTERN = {
  tap: 8,
  medium: 18,
  success: [12, 50, 25, 50, 50],
  record: [30, 60, 30, 60, 90],
  warning: [40, 80, 40],
  heavy: [20, 40, 80, 40, 120],
}
const IMPACT = { tap: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy }

export function haptic(kind = 'tap') {
  if (Capacitor.isNativePlatform()) {
    let p
    if (kind === 'success') p = Haptics.notification({ type: NotificationType.Success })
    else if (kind === 'warning') p = Haptics.notification({ type: NotificationType.Warning })
    else if (kind === 'record') {
      // Potvrzení a po chvilce těžký úder — „dopad činky".
      p = Haptics.notification({ type: NotificationType.Success })
      setTimeout(() => Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {}), 220)
    } else p = Haptics.impact({ style: IMPACT[kind] ?? ImpactStyle.Light })
    p.catch(() => {})
    return
  }
  if (navigator.vibrate) navigator.vibrate(WEB_PATTERN[kind] ?? WEB_PATTERN.tap)
}

export function initNative() {
  if (!Capacitor.isNativePlatform()) return

  // Status bar podle tématu. Názvy stylů v Capacitoru jsou obráceně, než
  // by člověk čekal: Style.Dark = SVĚTLÝ text (pro tmavé pozadí),
  // Style.Light = TMAVÝ text (pro světlé pozadí). Dřív tu bylo napevno
  // Style.Light, tedy tmavé hodiny na černé appce.
  const syncStatusBar = (light) => {
    StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {})
    // Barva pozadí status baru (jen Android; na iOS metoda chybí → spolkni chybu).
    StatusBar.setBackgroundColor({ color: light ? '#f1efe9' : '#121315' }).catch(() => {})
  }
  syncStatusBar(isLightTheme())
  window.addEventListener(THEME_EVENT, (e) => syncStatusBar(!!e.detail?.light))

  // Skryj splash screen, jakmile je appka připravená.
  SplashScreen.hide().catch(() => {})

  // Android hardwarové tlačítko „zpět": vrať se v historii; na kořeni appku
  // jen minimalizuj (ne ukonči) — přirozenější chování než tvrdý exit.
  App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else App.minimizeApp()
  })
}
