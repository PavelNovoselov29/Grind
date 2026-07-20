// =============================================================
//  Nativní (Capacitor) inicializace — běží JEN v mobilní appce
//  (Android/iOS), na webu/desktopu se přeskočí.
// =============================================================
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { App } from '@capacitor/app'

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
