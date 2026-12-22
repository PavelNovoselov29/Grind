// Spodní navigační lišta — čtyři sekce a uprostřed rychlý start tréninku.
// Plný povrch, bez skla a záře: aktivní záložku označuje barva textu,
// tučnost A proužek nad ikonou (barva není jediný znak).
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
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]" aria-label="Main">
      <div className="mx-auto grid max-w-md grid-cols-5 items-stretch px-1">
        {tabs.slice(0, 2).map((tab) => (
          <Tab key={tab.to} to={tab.to} Icon={tab.Icon} label={t(tab.labelKey)} />
        ))}

        {/* Prostřední akce — „+" spustí rovnou trénink (nebo vrátí do
            rozdělaného). Není akcentová: akcent patří hlavnímu tlačítku
            obrazovky, a dvě oranžové plochy pod sebou by se praly. */}
        <div className="flex items-center justify-center">
          <button
            onClick={() => navigate('/workout/active')}
            className="tap flex h-12 w-14 items-center justify-center rounded-xl bg-ink text-bg"
            aria-label={t('nav.startWorkout')}
          >
            <PlusIcon size={26} />
          </button>
        </div>

        {tabs.slice(2).map((tab) => (
          <Tab key={tab.to} to={tab.to} Icon={tab.Icon} label={t(tab.labelKey)} />
        ))}
      </div>
    </nav>
  )
}

function Tab({ to, label, Icon }) {
  return (
    <NavLink to={to} end={to === '/'} className="relative flex min-h-[56px] flex-col items-center justify-center gap-1">
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={`absolute inset-x-4 top-0 h-[3px] rounded-b ${isActive ? 'bg-ink' : 'bg-transparent'}`}
          />
          <Icon size={22} className={isActive ? 'text-ink' : 'text-ink2'} />
          <span className={`text-xs ${isActive ? 'font-bold text-ink' : 'font-medium text-ink2'}`}>{label}</span>
        </>
      )}
    </NavLink>
  )
}
