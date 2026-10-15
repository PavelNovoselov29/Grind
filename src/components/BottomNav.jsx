// Spodní navigační lišta (bottom tab bar) — mobilní standard, dosažitelná
// palcem. Plovoucí glass panel s bílým neonovým nasvícením ikon. Zobrazuje
// se jen v sekci Trénink (rozcestník a Výživa ji nemají).
import { NavLink, useNavigate } from 'react-router-dom'
import { HomeIcon, HistoryIcon, ChartIcon, UserIcon, PlusIcon } from './icons'
import { useI18n } from '../lib/i18n'

const tabs = [
  { to: '/', labelKey: 'nav.home', Icon: HomeIcon },
  { to: '/history', labelKey: 'nav.history', Icon: HistoryIcon },
  { to: '/stats', labelKey: 'nav.stats', Icon: ChartIcon },
  { to: '/profile', labelKey: 'nav.profile', Icon: UserIcon },
]

export default function BottomNav() {
  const { t } = useI18n()
  const navigate = useNavigate()
  return (
    // Pozadí a linka jsou na celém <nav>, ne jen na vnitřním řádku: pruh
    // safe-area pod ním (domovská linka iPhonu, ~34 px) byl jinak průhledný,
    // obsah pod ním při scrollu projížděl a lišta vypadala, že visí ve vzduchu.
    <nav className="glass fixed inset-x-0 bottom-0 z-20 border-t border-line pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-center px-2 py-2.5">
        {/* Levá skupina */}
        <div className="flex flex-1 items-center justify-around">
          {tabs.slice(0, 2).map((tab) => (
            <Tab key={tab.to} to={tab.to} Icon={tab.Icon} label={t(tab.labelKey)} />
          ))}
        </div>

        {/* Prostřední akce — „+" spustí rovnou aktivní trénink. */}
        <button
          onClick={() => navigate('/workout/active')}
          className="group -mt-8 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-bg transition-transform duration-200 ease-out will-change-transform hover:scale-105 active:scale-90"
          style={{
            backgroundImage:
              'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
            boxShadow: '0 10px 28px -6px rgb(var(--color-accent) / 0.65)',
            transitionTimingFunction: 'var(--ease-spring)',
          }}
          aria-label={t('nav.startWorkout')}
        >
          <PlusIcon
            size={28}
            className="transition-transform duration-300 group-hover:rotate-90"
          />
        </button>

        {/* Pravá skupina */}
        <div className="flex flex-1 items-center justify-around">
          {tabs.slice(2).map((tab) => (
            <Tab key={tab.to} to={tab.to} Icon={tab.Icon} label={t(tab.labelKey)} />
          ))}
        </div>
      </div>
    </nav>
  )
}

// Jedna záložka v bílém neonu — ve výchozím stavu jemná záře, aktivní tab
// svítí naplno (silnější glow ikony i popisku).
function Tab({ to, label, Icon }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className="relative flex w-16 flex-col items-center gap-1 text-[0.65rem] font-semibold"
    >
      {({ isActive }) => (
        <span
          className="flex flex-col items-center gap-1 transition-all duration-300"
          style={{
            color: isActive ? '#ffffff' : 'rgb(255 255 255 / 0.6)',
            transform: isActive ? 'translateY(-2px)' : 'none',
            filter: isActive
              ? 'drop-shadow(0 0 6px rgb(255 255 255 / 0.95)) drop-shadow(0 0 14px rgb(255 255 255 / 0.55))'
              : 'drop-shadow(0 0 4px rgb(255 255 255 / 0.35))',
            textShadow: isActive
              ? '0 0 8px rgb(255 255 255 / 0.8)'
              : '0 0 6px rgb(255 255 255 / 0.25)',
            transitionTimingFunction: 'var(--ease-spring)',
          }}
        >
          <Icon size={22} />
          <span>{label}</span>
          {/* Animovaný indikátor aktivní záložky — tečka, která pružně naskočí. */}
          <span
            className="h-1 w-1 rounded-full bg-white transition-all duration-300"
            style={{
              opacity: isActive ? 1 : 0,
              transform: isActive ? 'scale(1)' : 'scale(0)',
              boxShadow: '0 0 6px rgb(255 255 255 / 0.9)',
              transitionTimingFunction: 'var(--ease-spring)',
            }}
          />
        </span>
      )}
    </NavLink>
  )
}
