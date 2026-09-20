// Stopky odpočinku mezi sériemi. Klikneš na přednastavený čas a odpočítává.
import { useEffect, useRef, useState } from 'react'
import { XIcon } from './icons'

const PRESETS = [60, 90, 120, 180] // sekundy

export default function RestTimer({ startSignal = 0, autoSeconds = 90 }) {
  const [seconds, setSeconds] = useState(0)
  const [running, setRunning] = useState(false)
  const intervalRef = useRef(null)

  // Automatický start po splnění série (rodič zvýší startSignal).
  useEffect(() => {
    if (startSignal > 0) {
      setSeconds(autoSeconds)
      setRunning(true)
    }
  }, [startSignal, autoSeconds])

  useEffect(() => {
    if (!running) return
    intervalRef.current = setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          clearInterval(intervalRef.current)
          setRunning(false)
          // Krátká vibrace na mobilu (pokud to zařízení umí).
          if (navigator.vibrate) navigator.vibrate(400)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(intervalRef.current)
  }, [running])

  function start(sec) {
    setSeconds(sec)
    setRunning(true)
  }
  function stop() {
    setRunning(false)
    setSeconds(0)
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')

  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">⏱️ Rest</span>
        <span
          className={`font-mono text-2xl font-bold ${
            running ? 'text-accent' : 'text-gray-500'
          }`}
        >
          {mm}:{ss}
        </span>
      </div>
      <div className="flex gap-2">
        {PRESETS.map((sec) => (
          <button
            key={sec}
            onClick={() => start(sec)}
            className="flex-1 rounded-lg border border-line py-2 text-sm text-gray-300 active:scale-95"
          >
            {sec < 120 ? `${sec}s` : `${sec / 60}m`}
          </button>
        ))}
        {running && (
          <button
            onClick={stop}
            className="rounded-lg border border-line px-3 py-2 text-sm text-gray-400 active:scale-95"
          >
            <XIcon size={14} />
          </button>
        )}
      </div>
    </section>
  )
}
