// Skener čárového kódu — nativní BarcodeDetector (Edge/Chrome) + kamera.
// Když kamera není k dispozici (typicky desktop z file://), nabídne ruční
// zadání kódu. onDetected(code) dostane naskenovaný/zadaný EAN/UPC.
import { useEffect, useRef, useState } from 'react'
import { XIcon } from './icons'

export default function BarcodeScanner({ onDetected, onClose }) {
  const videoRef = useRef(null)
  const [status, setStatus] = useState('starting') // starting | scanning | nocam
  const [manual, setManual] = useState('')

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

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <header className="flex items-center justify-between p-4">
        <h2 className="text-lg font-bold text-white">Scan barcode</h2>
        <button
          onClick={onClose}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-gray-300 active:scale-95"
          aria-label="Close"
        >
          <XIcon size={18} />
        </button>
      </header>

      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          muted
          playsInline
        />
        {/* Zaměřovací rámeček */}
        {status === 'scanning' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-40 w-72 rounded-xl border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" />
          </div>
        )}
        {status === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400">
            Starting camera…
          </div>
        )}
        {status === 'nocam' && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-gray-400">
            Camera isn’t available here (the desktop app blocks it). Type the
            barcode number below instead.
          </div>
        )}
      </div>

      {/* Ruční zadání kódu — funguje všude, i bez kamery */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const code = manual.replace(/\D/g, '')
          if (code) onDetected(code)
        }}
        className="glass border-t border-line p-4"
      >
        <label className="mb-1 block text-xs text-gray-400">Enter barcode number</label>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            inputMode="numeric"
            placeholder="e.g. 3017620422003"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <button type="submit" className="btn-primary px-5">
            Find
          </button>
        </div>
      </form>
    </div>
  )
}
