import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
// Úzké písmo číslic a nadpisů — přibalené v appce (žádné CDN, jede i offline).
import '@fontsource-variable/sofia-sans-extra-condensed'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary'
import { AuthProvider } from './context/AuthContext'
import { initTheme } from './lib/theme'
import { initTypeScale } from './lib/typeScale'
import { I18nProvider, getSavedLang } from './lib/i18n'
import { initNative } from './lib/native'
import { warmUp } from './lib/api'

// Nastav uložené barevné téma hned na začátku (před vykreslením).
initTheme()
// Velikost textu podle nastavení telefonu (Dynamic Type).
initTypeScale()
// Nastav jazyk dokumentu podle uložené volby.
document.documentElement.setAttribute('lang', getSavedLang())
// Nativní (mobilní) inicializace — na webu/desktopu se přeskočí.
initNative()
// Probuď backend hned při startu (Render free tier server uspává). Než
// uživatel vyplní přihlášení/registraci, server je už nažhavený. Nic neblokuje.
warmUp()
// Safari na iOS (i webview v Capacitoru) nezapne `:active`, dokud stránka
// nemá žádný posluchač touchstart — stlačení tlačítek (.tap, active:scale)
// se tak na iPhonu vůbec neukazovalo a appka působila, že na dotek nereaguje.
// Prázdný pasivní posluchač stačí a scrollování nebrzdí.
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* HashRouter = routování (funguje i z file:// jako desktop appka), AuthProvider = info o přihlášení */}
    <HashRouter>
      <I18nProvider>
        <AuthProvider>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </AuthProvider>
      </I18nProvider>
    </HashRouter>
  </StrictMode>
)
