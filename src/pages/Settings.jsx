// Nastavení — vzhled (téma), nápověda, export dat a účet.
// Vypadá jako systémové nastavení: oddíly s nadpisem a řádky. Tři hlavní
// témata jsou řádky; sedm starších barevných je schovaných pod jedním
// řádkem „More themes" (dřív mřížka 2×4 stejných dlaždic s prázdnou buňkou).
// Účet (odhlášení a zrušení) je schválně až úplně dole: sem se nedá dostat
// omylem palcem, na rozdíl od konce Profilu těsně nad spodní lištou.
import { goBackOr } from '../lib/useSheetFocus'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { THEMES, applyTheme, getSavedTheme } from '../lib/theme'
import { useAuth } from '../context/AuthContext'
import * as backend from '../lib/backend'
import { getProfile, deleteAccount, listWorkouts } from '../lib/backend'
import { downloadFile, workoutsToCSV, stamp, collectExport } from '../lib/exportData'
import { ChevronLeft, ChevronRight, CheckIcon } from '../components/icons'
import ConfirmSheet from '../components/ConfirmSheet'
import { replayTutorial } from '../lib/tutorial'

// Tři témata systému „Iron" jdou první; zbytek jsou barevná témata
// z dřívějška, která zůstávají kvůli lidem, co si je vybrali.
const MAIN_IDS = ['auto', 'black', 'chalk']
const MAIN_NOTES = {
  auto: 'Dark or light, follows your phone',
  black: 'Dark',
  chalk: 'Light',
}

export default function Settings() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const userId = user?.id
  const [theme, setTheme] = useState(getSavedTheme())
  // Kdo má vybrané jedno ze starších témat, musí ho vidět zaškrtnuté hned,
  // ne až po rozbalení — jinak by to vypadalo, že není vybrané nic.
  const [moreOpen, setMoreOpen] = useState(() => !MAIN_IDS.includes(getSavedTheme()))
  // Zrušení účtu (přestěhované z Profilu beze změny chování).
  const [profile, setProfile] = useState(null) // jen kvůli jménu a XP v potvrzení
  const [askDelete, setAskDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Potvrzení má pojmenovat, co zmizí (jméno, XP). Když se profil nenačte,
  // potvrzení se obejde bez čísel — mazání na něm nezávisí.
  useEffect(() => {
    if (!userId) return
    let alive = true
    getProfile(userId).then(({ data }) => {
      if (alive && data) setProfile(data)
    })
    return () => {
      alive = false
    }
  }, [userId])
  const [exporting, setExporting] = useState('') // '' | 'json' | 'csv'
  const [exportMsg, setExportMsg] = useState(null) // { ok, text }

  const main = MAIN_IDS.map((id) => THEMES.find((t) => t.id === id)).filter(Boolean)
  const classic = THEMES.filter((t) => !MAIN_IDS.includes(t.id))

  function choose(id) {
    applyTheme(id) // hned se projeví v celé appce
    setTheme(id)
  }

  // Export všech dat jako JSON (tréninky + váha + míry).
  async function exportJSON() {
    setExporting('json')
    setExportMsg(null)
    try {
      // Když se cokoli nenačte, soubor se nevytvoří (viz collectExport).
      const { data, error } = await collectExport(backend, user.id)
      if (error) {
        setExportMsg({ ok: false, text: `${error} No file was saved. Check your connection and try again.` })
        setExporting('')
        return
      }
      const name = stamp('grind-export', 'json')
      downloadFile(name, JSON.stringify(data, null, 2), 'application/json')
      setExportMsg({ ok: true, text: `Download started: ${name} · ${data.workouts.length} workouts.` })
    } catch {
      // Dřív pád exportu nechal tlačítka navždy vypnutá a nic neřekl.
      setExportMsg({ ok: false, text: 'The export failed and no file was saved. Try again.' })
    }
    setExporting('')
  }

  // Export tréninků jako CSV (řádek na sérii).
  async function exportCSV() {
    setExporting('csv')
    setExportMsg(null)
    try {
      const { data, error } = await listWorkouts(user.id)
      if (error || !Array.isArray(data)) {
        setExportMsg({ ok: false, text: 'Could not load workouts. No file was saved. Check your connection and try again.' })
        setExporting('')
        return
      }
      const name = stamp('grind-workouts', 'csv')
      downloadFile(name, workoutsToCSV(data || []), 'text/csv')
      setExportMsg({ ok: true, text: `Download started: ${name} · ${(data || []).length} workouts.` })
    } catch {
      setExportMsg({ ok: false, text: 'The export failed and no file was saved. Try again.' })
    }
    setExporting('')
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-2">
      <header>
        <button onClick={() => goBackOr(navigate, '/profile')} className="btn-icon -ml-3" aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <h1 className="screen-title mt-2">Settings</h1>
      </header>

      <section className="mt-6" aria-labelledby="set-appearance">
        <h2 id="set-appearance" className="sec-title">
          Appearance
        </h2>
        <div className="mt-2">
          {main.map((t) => {
            const active = t.id === theme
            return (
              <button key={t.id} onClick={() => choose(t.id)} aria-pressed={active} className="row">
                <Swatch theme={t} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-ink ${active ? 'font-bold' : 'font-semibold'}`}>{t.name}</span>
                  <span className="block text-sm text-ink2">{MAIN_NOTES[t.id]}</span>
                </span>
                {/* Výběr se pozná fajfkou a tučným názvem, ne barvou rámečku. */}
                {active && <CheckIcon size={20} className="shrink-0 text-ink" />}
              </button>
            )
          })}
        </div>

        {/* Starší barevná témata: jeden řádek, který se rozbalí na stejné
            řádky jako tři hlavní (vzorek, název, fajfka). */}
        <div className="border-t border-line">
          <button
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            aria-controls="set-more-themes"
            className="row"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">More themes</span>
              <span className="block text-sm text-ink2">
                {classic.some((t) => t.id === theme)
                  ? `Selected: ${classic.find((t) => t.id === theme).name}`
                  : `${classic.length} older colour themes`}
              </span>
            </span>
            {/* Sada ikon nemá šipku dolů, proto otočená šipka vpravo:
                dolů = rozbalí se, nahoru = sbalí. Stav říká i aria-expanded. */}
            <ChevronRight size={18} className={`shrink-0 text-ink3 ${moreOpen ? '-rotate-90' : 'rotate-90'}`} />
          </button>
          {moreOpen && (
            <div id="set-more-themes" className="border-t border-line">
              {classic.map((t) => {
                const active = t.id === theme
                return (
                  <button key={t.id} onClick={() => choose(t.id)} aria-pressed={active} className="row">
                    <Swatch theme={t} />
                    <span className={`min-w-0 flex-1 break-words text-ink ${active ? 'font-bold' : 'font-semibold'}`}>
                      {t.name}
                    </span>
                    {active && <CheckIcon size={20} className="shrink-0 text-ink" />}
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <p className="mt-3 text-sm text-ink2">Rank colours stay the same in every theme.</p>
      </section>

      {/* Průvodce appkou — kdo ho přeskočil, najde ho tady. */}
      <section className="mt-8" aria-labelledby="set-help">
        <h2 id="set-help" className="sec-title">
          Help
        </h2>
        <div className="mt-2">
          <button onClick={() => user && replayTutorial(user.id)} className="row">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">Show how Grind works</span>
              <span className="block text-sm text-ink2">A short guide to the main screens</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink3" />
          </button>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="set-data">
        <h2 id="set-data" className="sec-title">
          Your data
        </h2>
        <div className="mt-2">
          <button onClick={exportJSON} disabled={!!exporting} className="row disabled:opacity-45">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">
                {exporting === 'json' ? 'Exporting…' : 'Export all data (JSON)'}
              </span>
              <span className="block text-sm text-ink2">Full backup: workouts, plans, body weight, measurements, nutrition</span>
            </span>
          </button>
          <button onClick={exportCSV} disabled={!!exporting} className="row disabled:opacity-45">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">
                {exporting === 'csv' ? 'Exporting…' : 'Export workouts (CSV)'}
              </span>
              <span className="block text-sm text-ink2">One row per set, opens in Excel or Numbers</span>
            </span>
          </button>
        </div>
        {exportMsg && (
          <p className={`mt-2 text-sm ${exportMsg.ok ? 'text-ink2' : 'text-danger'}`} role={exportMsg.ok ? 'status' : 'alert'}>
            {exportMsg.text}
          </p>
        )}
        <p className="mt-3 text-sm text-ink2">
          Exports are saved to a file on this device. Nothing is sent anywhere.
        </p>
      </section>

      {/* Účet: poslední skupina na obrazovce. Odhlášení je obyčejný řádek,
          zrušení účtu až úplně pod ním a oddělené mezerou, ať se nedá
          trefit místo odhlášení. Být tu musí — účet jde v appce založit,
          takže musí jít i zrušit. */}
      <section className="mt-8" aria-labelledby="set-account">
        <h2 id="set-account" className="sec-title">
          Account
        </h2>
        <div className="mt-2">
          <button onClick={logout} className="row font-semibold text-ink">
            Log out
          </button>
        </div>
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-sm text-ink2">
            Deleting your account permanently removes every workout, set and record in it.
          </p>
          <button
            onClick={() => {
              setDeleteError('')
              setAskDelete(true)
            }}
            disabled={deleting}
            className="btn-danger mt-3 w-full"
          >
            {deleting ? 'Deleting…' : 'Delete account…'}
          </button>
          {deleteError && (
            <p className="mt-2 text-sm text-danger" role="alert">
              {deleteError}
            </p>
          )}
        </div>
      </section>

      {askDelete && (
        <ConfirmSheet
          title="Delete your account?"
          note={`${profile?.username || 'Your account'}, ${(profile?.total_xp ?? 0).toLocaleString('en')} XP and every workout you have logged will be erased. This cannot be undone and there is no backup.`}
          confirmLabel="Delete for good"
          cancelLabel="Keep my account"
          onConfirm={async () => {
            setAskDelete(false)
            setDeleting(true)
            const { error } = await deleteAccount(userId)
            setDeleting(false)
            if (error) {
              // Účet zůstal — řekni to rovnou, ať uživatel neodejde
              // s dojmem, že je smazaný.
              setDeleteError(
                error.message
                  ? `${error.message} Your account was not deleted.`
                  : 'Couldn’t delete the account, so nothing was removed. Try again.'
              )
              return
            }
            navigate('/login', { replace: true })
          }}
          onCancel={() => setAskDelete(false)}
        />
      )}
    </div>
  )
}

// Vzorek tématu: podklad a tečka akcentu. Barvy jsou náhledové hodnoty
// z lib/theme.js (data o tématu), ne styl téhle obrazovky. „Match phone"
// nemá vlastní barvy, proto je vzorek půlený: tmavá a světlá polovina.
function Swatch({ theme }) {
  const box = 'h-10 w-10'
  const dot = 'h-4 w-4'
  return (
    <span
      className={`relative flex ${box} shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line`}
      style={{ backgroundColor: theme.bg }}
      aria-hidden="true"
    >
      {theme.id === 'auto' && (
        <span className="absolute inset-y-0 right-0 w-1/2" style={{ backgroundColor: theme.card }} />
      )}
      <span className={`relative ${dot} rounded-full`} style={{ backgroundColor: theme.accent }} />
    </span>
  )
}
