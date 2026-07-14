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
    <nav className="fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)]">
      <div className="glass mx-auto flex max-w-md items-center border-t border-line px-2 py-2.5">
        {/* Levá skupina */}
        <div className="flex flex-1 items-center justify-around">
          {tabs.slice(0, 2).map((tab) => (
            <Tab key={tab.to} to={tab.to} Icon={tab.Icon} label={t(tab.labelKey)} />
          ))}
        </div>

        {/* Prostřední akce — „+" spustí rovnou aktivní trénink. */}
        <button
          onClick={() => navigate('/workout/active')}
          className="-mt-8 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-bg transition-transform active:scale-95"
          style={{
            backgroundImage:
              'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
            boxShadow: '0 10px 28px -6px rgb(var(--color-accent) / 0.65)',
          }}
          aria-label={t('nav.startWorkout')}
        >
          <PlusIcon size={28} />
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
          className="flex flex-col items-center gap-1 transition-all duration-200"
          style={{
            color: isActive ? '#ffffff' : 'rgb(255 255 255 / 0.6)',
            filter: isActive
              ? 'drop-shadow(0 0 6px rgb(255 255 255 / 0.95)) drop-shadow(0 0 14px rgb(255 255 255 / 0.55))'
              : 'drop-shadow(0 0 4px rgb(255 255 255 / 0.35))',
            textShadow: isActive
              ? '0 0 8px rgb(255 255 255 / 0.8)'
              : '0 0 6px rgb(255 255 255 / 0.25)',
          }}
        >
          <Icon size={22} />
          <span>{label}</span>
        </span>
      )}
    </NavLink>
  )
}
