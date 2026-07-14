// Konfety — padající barevné kousky (čisté CSS). Vygenerují se jednou.
import { useState } from 'react'

const DEFAULT = ['#00ff41', '#fbbf24', '#60a5fa', '#ff2d55', '#a855f7']

export default function Confetti({ count = 44, colors = DEFAULT }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      dur: 1.6 + Math.random() * 1.6,
      color: colors[i % colors.length],
      rot: Math.random() * 360,
    }))
  )

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            transform: `rotate(${p.rot}deg)`,
          }}
        />
      ))}
    </div>
  )
}
