// Osa s kotouči — podpis appky. Vedle váhy série ukáže, co naložit na jednu
// stranu, v barvách skutečných kotoučů, a totéž řekne textem („20 + 2.5").
// Kreslí se jen u cviků s velkou činkou; u jednoruček a strojů by lhala.
import { platesPerSide, platesText, PLATE_LOOK, BAR_KG } from '../lib/plates'

export default function PlateBar({ weight, height = 44, className = '' }) {
  const load = platesPerSide(weight)
  if (!load) return null
  const text = load.plates.length
    ? `${platesText(load.plates)} per side`
    : `empty ${BAR_KG} kg bar`
  return (
    <div
      className={`flex items-center gap-3 ${className}`}
      role="img"
      aria-label={`Barbell load: ${text}${load.exact ? '' : ' (closest plates)'}`}
    >
      <div className="flex min-w-0 flex-1 items-center" style={{ height }} aria-hidden="true">
        {/* Objímka: tady osa začíná, kotouče se nasouvají zleva doprava. */}
        <span className="mr-1 shrink-0 rounded-sm bg-ink2" style={{ width: 8, height: height * 0.42 }} />
        {load.plates.map((p, k) => {
          const look = PLATE_LOOK[p]
          return (
            <span
              // Klíč nese i váhu: změna váhy = jiný kotouč = krátké „nasazení".
              key={`${k}-${p}`}
              className="plate plate-in"
              style={{ width: look.w, height: height * look.h, background: look.color }}
            />
          )
        })}
        <span className="h-2 min-w-[16px] flex-1 rounded-sm bg-ink3/60" />
      </div>
      <span className="shrink-0 whitespace-nowrap text-right text-base font-semibold text-ink tabular-nums">
        {load.exact ? '' : '≈ '}
        {text}
      </span>
    </div>
  )
}
