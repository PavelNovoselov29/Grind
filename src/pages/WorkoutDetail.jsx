// Detail jednoho tréninku — souhrn, rozbor a cviky se sériemi v tabulce.
import { goBackOr } from '../lib/useSheetFocus'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getWorkout, listWorkouts, renameWorkout, deleteWorkout } from '../lib/backend'
import ConfirmSheet from '../components/ConfirmSheet'
import SessionReview from '../components/SessionReview'
import { VERDICT } from '../lib/verdict'
import { buildReview } from '../lib/sessionReview'
import { ChevronLeft, ChevronRight, PencilIcon } from '../components/icons'
import { formatDay, formatDuration, formatTime, trimNum } from '../lib/progressSummary'

// Sjednotí tvar dat z lokálního i online režimu na [{ name, sets }].
function normalizeExercises(workout) {
  if (!workout) return []
  // Lokální režim: workout.exercises = [{ name, sets }]
  if (Array.isArray(workout.exercises)) return workout.exercises
  // Online režim: workout.workout_exercises = [{ exercises:{name}, sets }]
  if (Array.isArray(workout.workout_exercises)) {
    return workout.workout_exercises
      .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
      .map((we) => ({
        name: we.exercises?.name || 'Exercise',
        sets: (we.sets || []).sort((a, b) => a.set_number - b.set_number),
      }))
  }
  return []
}

const hasRir = (s) => s.rir != null && s.rir !== ''

export default function WorkoutDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const userId = user?.id // efekt potřebuje jen id, ne celý objekt
  const navigate = useNavigate()
  const [workout, setWorkout] = useState(null)
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const [error, setError] = useState('')
  const nameRef = useRef(null)

  useEffect(() => {
    if (!userId) return
    // Detail + historie naráz: z historie se počítá rozbor (porovnání se
    // starším tréninkem, stagnace). Bereme jen tréninky STARŠÍ než tenhle,
    // ať se do porovnání nepletou pozdější.
    Promise.all([getWorkout(userId, id), listWorkouts(userId)]).then(([w, all]) => {
      setWorkout(w.data)
      setName(w.data?.name || '')
      if (w.data) {
        const older = (all.data || []).filter(
          (x) => x.id !== w.data.id && new Date(x.finished_at) < new Date(w.data.finished_at)
        )
        // Rozbor je bonus — když spadne, detail tréninku se má ukázat i bez něj.
        try {
          setReview(buildReview({ ...w.data, exercises: normalizeExercises(w.data) }, older))
        } catch {
          setReview(null)
        }
      }
      setLoading(false)
    })
  }, [userId, id])

  if (loading) return <p className="mx-auto max-w-md px-4 pt-6 text-ink2">Loading…</p>
  if (!workout)
    return (
      <div className="mx-auto max-w-md px-4 pt-6">
        <h1 className="screen-title">Not found</h1>
        <p className="mt-2 text-base text-ink2">This workout is not in your history. It may have been deleted.</p>
        <button onClick={() => navigate('/history', { replace: true })} className="btn-secondary mt-4 w-full">
          Back to history
        </button>
      </div>
    )

  const exercises = normalizeExercises(workout)
  const totalSets = exercises.reduce((n, ex) => n + ex.sets.length, 0)
  const dur = formatDuration(workout.started_at, workout.finished_at)
  const xp = workout.xp_earned ?? 0

  async function rename() {
    const clean = name.trim()
    if (!clean || clean === workout.name) {
      setName(workout.name)
      return
    }
    setSaving(true)
    const { error: err } = await renameWorkout(userId, workout.id, clean)
    setSaving(false)
    if (err) {
      setError(err.message || 'Couldn’t rename the workout. Check your connection and try again.')
      setName(workout.name)
      return
    }
    setError('')
    setWorkout({ ...workout, name: clean })
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-2">
      {/* Zpět: jen ikona, sama na řádku vlevo nahoře, nadpis pod ní —
          stejně na všech obrazovkách druhé úrovně. */}
      <button onClick={() => goBackOr(navigate, '/history')} className="btn-icon -ml-3" aria-label="Back">
        <ChevronLeft size={24} aria-hidden="true" />
      </button>

      <header>
        {/* Název jde přepsat rovnou tady — žádný zvláštní režim úprav.
            Ukládá se, až když pole opustíš (nebo Enterem), ať se nepíše do
            databáze na každé písmeno. Tužka a linka říkají, že je to pole.
            Tužka je skutečné tlačítko 44×44 (dřív bledá ikonka 18 px, kterou
            nikdo nenašel): skočí do pole a označí název k přepsání. */}
        <div className="flex items-center gap-1 border-b border-line focus-within:border-ink">
          <input
            ref={nameRef}
            aria-label="Workout name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={rename}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            maxLength={80}
            enterKeyHint="done"
            className="t-num min-w-0 flex-1 bg-transparent py-2 text-4xl text-ink outline-none"
          />
          <button
            type="button"
            onClick={() => {
              nameRef.current?.focus()
              nameRef.current?.select()
            }}
            className="btn-icon -mr-3"
            aria-label="Rename workout"
          >
            <PencilIcon size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-sm text-ink2 tabular-nums">
          {formatDay(workout.finished_at)} · {formatTime(workout.finished_at)}
          {saving && ' · Saving…'}
        </p>
        {error && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </header>

      {/* Souhrn: jedna řada čísel místo tří stejných dlaždic s ikonou.
          Čtyři sloupce jen tam, kde se do každého vejde „1 h 59 min"
          (5,25 rem); jinak 2×2. Rozhoduje šířka v rem, takže velké písmo
          telefonu přepne mřížku samo — media query by ho neviděla, protože
          velikost písma nastavuje lib/typeScale na kořeni až za běhu.
          clamp(): záporný výraz → čtvrtina šířky, kladný → polovina. */}
      <dl
        className="mt-4 grid gap-3 border-y border-line py-3"
        style={{
          gridTemplateColumns:
            'repeat(auto-fit, minmax(clamp(calc(25% - 9px), calc((21rem + 36px - 100%) * 999), calc(50% - 6px)), 1fr))',
        }}
      >
        <Figure label="Volume" value={Math.round(workout.total_volume ?? 0).toLocaleString('en')} unit="kg" />
        <Figure label="Time" value={dur || '—'} />
        <Figure label="Sets" value={totalSets} />
        <Figure label="Earned" value={`+${xp}`} unit="XP" />
      </dl>

      {/* Rozbor je hotová komponenta s vlastní kartou — bez dalšího obalu. */}
      {review && (
        <div className="mt-6">
          <SessionReview review={review} showItems={false} />
        </div>
      )}

      {/* Cviky: nadpis vede na detail cviku, série jsou tabulka se
          zarovnanými čísly. Sloupec RIR se ukáže jen tam, kde ho cvik má. */}
      {exercises.map((ex, i) => {
        const work = ex.sets.filter((s) => !s.is_warmup)
        const top = Math.max(0, ...work.map((s) => Number(s.weight) || 0))
        const showRir = ex.sets.some(hasRir)
        // Cvik s vlastní vahou (shyby, kliky): ve sloupci kg by stála nula,
        // která vypadá jako nezapsaná váha. „BW" jen tehdy, když je nula
        // u všech sérií — jinak jde o cvik se zátěží a 0 je skutečná hodnota.
        const bodyweightOnly = ex.sets.length > 0 && ex.sets.every((s) => !(Number(s.weight) > 0))
        let n = 0 // číslo pracovní série (rozcvičky se nepočítají)
        // Směr proti minulému tréninku patří k nadpisu cviku: dřív stál
        // v samostatném seznamu nad tabulkami a cviky se vypisovaly dvakrát.
        const item = review?.items?.find((it) => it.name === ex.name)
        const verdict = item && item.verdict !== 'new' ? VERDICT[item.verdict] : null
        return (
          <section key={i} className="mt-8">
            <button
              onClick={() => navigate(`/exercise/${encodeURIComponent(ex.name)}`)}
              className="flex min-h-[44px] w-full items-center gap-2 text-left"
              aria-label={`${ex.name}: open exercise progress`}
            >
              <h2 className="sec-title min-w-0 flex-1 break-words">{ex.name}</h2>
              {verdict && <span className={`shrink-0 whitespace-nowrap text-sm font-semibold ${verdict.cls}`}>{verdict.label}</span>}
              {top > 0 && <span className="shrink-0 whitespace-nowrap text-sm text-ink2 tabular-nums">top {trimNum(top, 2)} kg</span>}
              <ChevronRight size={18} className="shrink-0 text-ink3" />
            </button>
            {ex.note && <p className="break-words text-sm text-ink2">Note: {ex.note}</p>}
            {ex.sets.length > 0 && (
              <table className="mt-1 w-full table-fixed border-collapse tabular-nums">
                <caption className="sr-only">Sets of {ex.name}</caption>
                {/* Hlavička sloupců je vidět jen u první tabulky; u dalších
                    zůstává pro čtečku. Pětkrát pod sebou to byl jen šum. */}
                <thead className={i > 0 ? 'sr-only' : undefined}>
                  <tr className="text-left text-xs text-ink2">
                    <th scope="col" className="w-1/4 py-2 font-medium">Set</th>
                    <th scope="col" className="py-2 text-right font-medium">kg</th>
                    <th scope="col" className="py-2 text-right font-medium">Reps</th>
                    {showRir && <th scope="col" className="py-2 text-right font-medium">RIR</th>}
                  </tr>
                </thead>
                <tbody>
                  {ex.sets.map((s, j) => {
                    if (!s.is_warmup) n++
                    return (
                      <tr key={j} className={`border-t border-line ${s.is_warmup ? 'text-ink2' : 'text-ink'}`}>
                        <th scope="row" className="w-1/4 py-2 text-left text-sm font-medium text-ink2">
                          {s.is_warmup ? 'Warm-up' : n}
                          {s.side ? ` ${s.side}` : ''}
                        </th>
                        <td className="py-2 text-right text-base font-semibold">
                          {bodyweightOnly ? <abbr title="body weight" aria-label="body weight" className="no-underline">BW</abbr> : trimNum(s.weight, 2)}
                        </td>
                        <td className="py-2 text-right text-base font-semibold">{Number(s.reps) || 0}</td>
                        {showRir && <td className="py-2 text-right text-sm text-ink2">{hasRir(s) ? s.rir : '—'}</td>}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </section>
        )
      })}

      {/* Smazání tréninku — až úplně dole a odděleně, ať se neplete
          s běžnou prací se stránkou. */}
      <div className="mt-12 border-t border-line pt-6">
        <button onClick={() => setAskDelete(true)} className="btn-danger w-full">
          Delete workout
        </button>
        <p className="mt-2 text-center text-sm text-ink2">
          Removes this session and takes its {xp} XP back off your total.
        </p>
        {/* Chyba mazání se ukáže tady, u tlačítka — nahoře by ji nikdo neviděl. */}
        {error && (
          <p className="mt-2 text-center text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </div>

      {askDelete && (
        <ConfirmSheet
          title="Delete this workout?"
          note={`${exercises.length} exercise${exercises.length === 1 ? '' : 's'}, ${totalSets} set${totalSets === 1 ? '' : 's'} and ${xp} XP will be gone. Your rank drops accordingly. This cannot be undone.`}
          confirmLabel="Delete workout"
          cancelLabel="Keep it"
          onConfirm={async () => {
            setAskDelete(false)
            const { error: err } = await deleteWorkout(userId, workout.id)
            if (err) {
              setError(err.message || 'Couldn’t delete the workout. Check your connection and try again.')
              return
            }
            navigate('/history', { replace: true })
          }}
          onCancel={() => setAskDelete(false)}
        />
      )}
    </div>
  )
}

// Jedno číslo souhrnu. Popisek nahoře, hodnota tabulkovými číslicemi.
function Figure({ label, value, unit }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink2">{label}</dt>
      {/* Číslo s jednotkou se nesmí rozdělit („4,095 k / g"). */}
      <dd className="mt-1 whitespace-nowrap font-semibold text-ink tabular-nums">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-ink2">{unit}</span>}
      </dd>
    </div>
  )
}
