// Obrazovka registrace nového účtu.
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { onWaking, warmUp } from '../lib/api'
import GoogleSignIn from '../components/GoogleSignIn'

export default function Register() {
  const { register, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const [waking, setWaking] = useState(false)

  // Probuď server při otevření obrazovky a poslouchej, jestli se zrovna
  // rozjíždí (cold start Renderu), ať můžeme ukázat hlášku místo zamrznutí.
  useEffect(() => {
    warmUp()
    return onWaking(setWaking)
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    if (password.length < 6) {
      setError('That password is too short. Use at least 6 characters.')
      return
    }
    setLoading(true)
    const { data, error } = await register(email, password, username)
    setLoading(false)
    if (error) {
      setError(errorText(error))
      return
    }
    // Podle nastavení serveru může být nutné potvrdit e-mail.
    if (data.session) navigate('/')
    else setInfo('Account created. Check your email and confirm it, then log in.')
  }

  // Registrace přes Google — server účet buď najde, nebo rovnou založí.
  async function handleGoogle(credential) {
    setError('')
    setInfo('')
    setLoading(true)
    const { error } = await loginWithGoogle(credential)
    setLoading(false)
    if (error) setError(errorText(error))
    else navigate('/')
  }

  return (
    // Obsah začíná nahoře značkou appky. Dřív byl formulář svisle
    // vycentrovaný: horních 40 % obrazovky bylo prázdných a nebylo poznat,
    // do jaké appky se člověk hlásí.
    <div className="mx-auto flex min-h-full max-w-md flex-col px-4 pb-8 pt-[calc(2rem+env(safe-area-inset-top))]">
      {/* Značka je h1 (globální styl h1 = úzké číselné písmo), název
          formuláře pod ní je obyčejný nadpis oddílu. */}
      <h1 className="font-num text-6xl font-extrabold uppercase text-ink">Grind</h1>
      <p className="mt-2 text-base text-ink2">Gym log. Start a workout in one tap.</p>

      <h2 className="sec-title mt-8">Create account</h2>

      <form onSubmit={handleSubmit} className="mt-4">
        <label htmlFor="reg-username" className="block text-sm font-semibold text-ink">
          Username
        </label>
        <input
          id="reg-username"
          className="input mt-1"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <label htmlFor="reg-email" className="mt-4 block text-sm font-semibold text-ink">
          Email
        </label>
        <input
          id="reg-email"
          className="input mt-1"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label htmlFor="reg-password" className="mt-4 block text-sm font-semibold text-ink">
          Password
        </label>
        {/* „Show" je text, ne ikona oka: je jednoznačný a nepotřebuje
            vysvětlení. Tlačítko leží uvnitř pole a má cíl aspoň 44 pt;
            type="button", ať formulář neodešle. */}
        <div className="relative mt-1">
          <input
            id="reg-password"
            className="input pr-20"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            aria-describedby="reg-password-hint"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
            aria-label="Show password"
            className="absolute inset-y-0 right-0 flex min-h-[44px] min-w-[72px] items-center justify-center rounded-xl px-3 text-sm font-semibold text-ink2 active:text-ink"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        <p id="reg-password-hint" className="mt-1 text-sm text-ink2">
          At least 6 characters.
        </p>
        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="mt-3 text-sm text-ink" role="status">
            {info}
          </p>
        )}
        {waking && !error && (
          <p className="mt-3 text-sm text-ink2" role="status">
            Waking up the server. The first try can take up to a minute.
          </p>
        )}
        <button className="btn-primary mt-6 w-full" disabled={loading}>
          {loading ? (waking ? 'Waking up server…' : 'Creating account…') : 'Create account'}
        </button>
      </form>

      {/* Registrace Googlem (jen když má server nastavené Client ID). */}
      <GoogleSignIn onCredential={handleGoogle} text="signup_with" />

      <Link to="/login" className="btn-text mt-3 w-full text-center">
        {/* „Log in" se nesmí rozlomit na dva řádky (při velkém písmu zbylo
            na konci řádku samotné „Log"). */}
        <span>
          Already have an account? <span className="whitespace-nowrap">Log in</span>
        </span>
      </Link>
    </div>
  )
}

// Chyba má říct, co se stalo a co s tím. Server posílá hlášky česky a appka
// je anglicky, proto se nejčastější případy překládají tady; neznámá hláška
// projde beze změny, ať se neztratí informace.
function errorText(error) {
  const msg = error?.message || ''
  if (error?.offline) return 'Can’t reach the server. Check your connection and try again.'
  if (msg.includes('already registered') || msg.includes('už je registrovaný'))
    return 'This email already has an account. Log in instead, or use another email.'
  if (msg.includes('přezdívku')) return 'That username is taken. Pick another one.'
  if (msg.includes('Google')) return 'Google sign-up didn’t go through. Try again, or sign up with your email.'
  if (error?.status === 400) return 'Enter your email and a password.'
  return msg || 'Couldn’t create the account. Try again.'
}
