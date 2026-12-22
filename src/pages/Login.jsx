// Obrazovka přihlášení.
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LOCAL_MODE } from '../lib/backend'
import { onWaking, warmUp } from '../lib/api'
import GoogleSignIn from '../components/GoogleSignIn'

export default function Login() {
  const { login, guest, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [waking, setWaking] = useState(false)

  // Probuď server při otevření obrazovky a sleduj cold start (viz Register).
  useEffect(() => {
    warmUp()
    return onWaking(setWaking)
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await login(email, password)
    setLoading(false)
    if (error) setError(errorText(error))
    else navigate('/') // úspěch → na úvodní obrazovku
  }

  // Google nám vrátil ID token → pošli ho serveru a přihlas se.
  async function handleGoogle(credential) {
    setError('')
    setLoading(true)
    const { error } = await loginWithGoogle(credential)
    setLoading(false)
    if (error) setError(errorText(error))
    else navigate('/')
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-4 py-8">
      <h1 className="screen-title">Log in</h1>
      <p className="mt-1 text-base text-ink2">Grind keeps your workouts, records and ranks.</p>

      {/* Lokální režim: data jsou jen v tomhle zařízení. Je to informace,
          ne varování, proto klidným textem. */}
      {LOCAL_MODE && (
        <p className="mt-4 rounded-xl border border-line bg-card p-3 text-sm text-ink2">
          Local mode: your account and data are stored only on this device.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6">
        <label htmlFor="login-email" className="block text-sm font-semibold text-ink">
          Email
        </label>
        <input
          id="login-email"
          className="input mt-1"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label htmlFor="login-password" className="mt-4 block text-sm font-semibold text-ink">
          Password
        </label>
        <input
          id="login-password"
          className="input mt-1"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {waking && !error && (
          <p className="mt-3 text-sm text-ink2" role="status">
            Waking up the server. The first try can take up to a minute.
          </p>
        )}
        <button className="btn-primary mt-6 w-full" disabled={loading}>
          {loading ? (waking ? 'Waking up server…' : 'Logging in…') : 'Log in'}
        </button>
      </form>

      {/* Přihlášení Googlem — zobrazí se jen když má server nastavené
          Google Client ID (jinak komponenta nevykreslí nic). */}
      <GoogleSignIn onCredential={handleGoogle} text="continue_with" />

      {/* Prohlížení bez přihlášení (host) — jen v lokálním režimu.
          V API režimu (vlastní PostgreSQL) host nedává smysl: data by šla
          do localStorage mimo server, takže tlačítko schováme. */}
      {LOCAL_MODE && (
        <button
          type="button"
          onClick={() => {
            guest()
            navigate('/')
          }}
          className="btn-secondary mt-3 w-full"
        >
          Continue without an account
        </button>
      )}

      {/* Odkaz jako tlačítko na celou šířku: „Sign up" uprostřed věty byl
          cíl menší než 44 px. */}
      <Link to="/register" className="btn-text mt-3 w-full text-center">
        No account yet? Create one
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
  if (msg.includes('Google') && error?.status === 503)
    return 'Google sign-in isn’t available right now. Log in with your email and password.'
  if (msg.includes('používá přihlášení přes Google'))
    return 'This account was created with Google. Use the Google button below.'
  if (msg.includes('Google')) return 'Google sign-in didn’t go through. Try again, or log in with your email and password.'
  if (error?.status === 401 || msg.includes('Wrong email') || msg.includes('Invalid login'))
    return 'Wrong email or password. Check both and try again.'
  if (error?.status === 400) return 'Enter your email and password.'
  return msg || 'Couldn’t log in. Try again.'
}
