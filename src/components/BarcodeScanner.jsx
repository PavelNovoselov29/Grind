// Skener čárového kódu — nativní BarcodeDetector (Edge/Chrome) + kamera.
// Když kamera není k dispozici (typicky desktop z file://), nabídne ruční
// zadání kódu. onDetected(code) dostane naskenovaný/zadaný EAN/UPC.
import { useEffect, useRef, useState } from 'react'
import { XIcon } from './icons'
import { useKeyboardInset } from '../lib/useKeyboardInset'

export default function BarcodeScanner({ onDetected, onClose }) {
  const videoRef = useRef(null)
  const [status, setStatus] = useState('starting') // starting | scanning | nocam
  const [manual, setManual] = useState('')
  const [manualError, setManualError] = useState('')
  const keyboard = useKeyboardInset()

  useEffect(() => {
    let stream
    let raf
    let cancelled = false

    async function start() {
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
        setStatus('nocam')
        return
      }
      try {
        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
        })
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setStatus('scanning')
        const tick = async () => {
          if (cancelled) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes && codes.length && codes[0].rawValue) {
              onDetected(codes[0].rawValue)
              return
            }
          } catch {
            /* jeden neúspěšný frame nevadí */
          }
          raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      } catch {
        setStatus('nocam') // kamera zamítnutá / nedostupná (file://)
      }
    }
    start()
    return () => {
      cancelled = true
      if (raf) cancelAnimationFrame(raf)
      if (stream) stream.getTracks().forEach((t) => t.stop())
    }
  }, [onDetected])

  // Podklad v barvě tématu, ne napevno černý: ve světlém tématu byl tmavý
  // text na černé nečitelný. Černá zůstává jen pod obrazem kamery.
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-bg pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
      role="dialog"
      aria-modal="true"
      aria-label="Scan barcode"
    >
      <header className="flex items-center justify-between gap-3 px-4 py-2">
        <h2 className="sec-title">Scan barcode</h2>
        <button onClick={onClose} className="btn-icon" aria-label="Close scanner">
          <XIcon size={22} />
        </button>
      </header>

      <div className={`relative flex-1 overflow-hidden ${status === 'scanning' ? 'bg-black' : ''}`}>
        <video
          ref={videoRef}
          className={`h-full w-full object-cover ${status === 'scanning' ? '' : 'invisible'}`}
          muted
          playsInline
        />
        {/* Zaměřovací rámeček: jen obrys, bez ztmavení okolí — kód se dá
            přečíst kdekoli v záběru, rámeček jen radí, kam mířit. */}
        {status === 'scanning' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-4">
            <div className="h-40 w-full max-w-[18rem] rounded-xl border-2 border-accent" />
            <p className="rounded-lg bg-bg px-3 py-1 text-sm text-ink">Point the camera at the barcode</p>
          </div>
        )}
        {status === 'starting' && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-base text-ink2" role="status">
            Starting camera…
          </p>
        )}
        {status === 'nocam' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className="sec-title">Camera isn’t available</p>
            <p className="mt-2 text-sm text-ink2">
              Allow camera access for Grind in your phone’s settings, or type the number printed under the barcode
              below.
            </p>
          </div>
        )}
      </div>

      {/* Ruční zadání kódu — funguje všude, i bez kamery. */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const code = manual.replace(/\D/g, '')
          if (code) onDetected(code)
          else setManualError('Type the digits printed under the barcode.')
        }}
        className="border-t border-line bg-bg px-4 py-3"
        // Klávesnice na iPhonu stránku jen překryje — pole se zvedne nad ni.
        style={keyboard ? { marginBottom: keyboard } : undefined}
      >
        <label htmlFor="barcode-manual" className="block text-sm font-semibold text-ink">
          Or type the barcode number
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="barcode-manual"
            className="input min-w-0 flex-1 tabular-nums"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 3017620422003"
            value={manual}
            onChange={(e) => {
              setManual(e.target.value)
              setManualError('')
            }}
          />
          <button type="submit" className="btn-secondary shrink-0">
            Find food
          </button>
        </div>
        {manualError && (
          <p className="mt-1 text-sm text-danger" role="alert">
            {manualError}
          </p>
        )}
      </form>
    </div>
  )
}
