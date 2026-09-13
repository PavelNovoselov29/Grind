// =============================================================
//  Tlačítko „Sign in with Google" (Google Identity Services).
//
//  Jak to funguje:
//   1) Zeptáme se serveru (/auth/config), jestli má nastavené Google
//      Client ID. Když ne, komponenta nevykreslí nic — appka jede dál
//      jen na e-mail + heslo.
//   2) Doneseme si Googlí skript a necháme Google vykreslit vlastní
//      tlačítko (vzhled i chování musí být od Googlu — je to podmínka).
//   3) Po přihlášení nám Google předá ID token („credential"), ten
//      pošleme na náš server, který ho ověří a vrátí naši session.
//
//  V nativní appce (Capacitor, capacitor://localhost) tohle nefunguje —
//  Google takový origin nepovolí. Tam se tlačítko schová.
// =============================================================
import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { api, API_MODE } from '../lib/api'

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const isNative = Capacitor.isNativePlatform()

// Skript načteme jen jednou pro celou appku (sdílený slib).
let scriptPromise = null
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT_SRC
    s.async = true
    s.defer = true
    s.onload = resolve
    s.onerror = () => {
      scriptPromise = null // ať to jde příště zkusit znovu
      reject(new Error('Google script failed to load.'))
    }
    document.head.appendChild(s)
  })
  return scriptPromise
}

// Client ID ze serveru — načteme jednou a zapamatujeme si ho.
let configPromise = null
function loadClientId() {
  if (!configPromise) {
    configPromise = api('/auth/config').then(({ data }) => data?.googleClientId || null)
  }
  return configPromise
}

/**
 * @param {(credential: string) => void} onCredential  dostane ID token od Googlu
 * @param {string} text  popisek: 'continue_with' | 'signin_with' | 'signup_with'
 * @param {boolean} withDivider  vykreslit nad tlačítkem oddělovač „or"
 */
export default function GoogleSignIn({
  onCredential,
  text = 'continue_with',
  withDivider = true,
}) {
  const boxRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  // Callback držíme v refu, ať se tlačítko nevykresluje znovu při každém renderu.
  const cbRef = useRef(onCredential)
  useEffect(() => {
    cbRef.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!API_MODE || isNative) return
    let cancelled = false

    ;(async () => {
      try {
        const clientId = await loadClientId()
        if (!clientId || cancelled) return
        await loadGsi()
        if (cancelled || !boxRef.current) return

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => cbRef.current?.(credential),
          // Bez FedCM by tlačítko v novém Chromu (3rd-party cookies) zlobilo.
          use_fedcm_for_prompt: true,
        })
        window.google.accounts.id.renderButton(boxRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'center',
          width: Math.min(boxRef.current.offsetWidth || 320, 400),
        })
        setReady(true)
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [text])

  if (!API_MODE || isNative || failed) return null

  // Dokud Google tlačítko nevykreslí, je celý blok schovaný (žádné poskakování
  // layoutu ani osamělý oddělovač „or", když Google není nastavený).
  return (
    <div className={ready ? 'animate-fade-up' : 'hidden'}>
      {withDivider && (
        <div className="my-5 flex items-center gap-3 text-xs text-gray-500">
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
      )}
      <div className="flex justify-center">
        <div ref={boxRef} className="w-full max-w-[400px] [color-scheme:light]" />
      </div>
    </div>
  )
}
