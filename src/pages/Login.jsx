// Obrazovka přihlášení.
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { API_MODE } from '../lib/backend'
import { DumbbellIcon } from '../components/icons'
import { onWaking, warmUp } from '../lib/api'
import GoogleSignIn from '../components/GoogleSignIn'
import { Gl } from '../components/glyphs'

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
    if (error) setError(přelozChybu(error.message))
    else navigate('/') // úspěch → na Dashboard
  }

  // Google nám vrátil ID token → pošli ho serveru a přihlas se.
  async function handleGoogle(credential) {
    setError('')
    setLoading(true)
    const { error } = await loginWithGoogle(credential)
    setLoading(false)
    if (error) setError(přelozChybu(error.message))
    else navigate('/')
  }

  return (
    <div className="relative mx-auto flex min-h-full max-w-md flex-col justify-center overflow-hidden p-6">
      {/* Záře v pozadí */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full blur-3xl"
        style={{ background: 'rgb(var(--color-accent) / 0.18)' }}
      />

      <div className="relative animate-fade-up">
        <div
          className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-bg"
          style={{
            backgroundImage:
              'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-dim)))',
            boxShadow: '0 12px 30px -8px rgb(var(--color-accent) / 0.6)',
          }}
        >
          <DumbbellIcon size={30} />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white">
          <span className="text-gradient">Grind</span>
        </h1>
        <p className="mb-6 mt-1 text-gray-400">Log in and let’s lift.</p>
      </div>

      {/* Upozornění na lokální režim (bez Supabase) */}
      {!API_MODE && (
        <p className="relative mb-6 rounded-xl border border-line bg-card p-3 text-xs text-gold animate-fade-up">
          <Gl name="flask" size={15} /> Local mode: your account and data are stored only in this browser.
          You can connect an online database later.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          className="input"
          type="email"
          placeholder="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="text-sm text-accent">{error}</p>}
        {waking && !error && (
          <p className="text-sm text-gray-400">
            Waking up the server… this can take up to a minute on the first try.
          </p>
        )}
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? (waking ? 'Waking up server…' : 'Logging in…') : 'Log in'}
        </button>
      </form>

      {/* Přihlášení Googlem — zobrazí se jen když má server nastavené
          Google Client ID (jinak komponenta nevykreslí nic). */}
      <GoogleSignIn onCredential={handleGoogle} text="continue_with" />

      {/* Bez účtu: data zůstanou v telefonu a po registraci se přenesou. */}
        <>
          <div className="my-5 flex items-center gap-3 text-xs text-gray-500">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
          <button
            type="button"
            onClick={() => {
              guest()
              navigate('/')
            }}
            className="w-full rounded-2xl border border-line py-3.5 font-semibold text-gray-200 active:scale-[0.97]"
          >
            {API_MODE ? 'Start without an account' : 'Browse without an account'}
          </button>
          {API_MODE && (
            <p className="mt-2 text-center text-xs text-gray-500">
              Your workouts stay on this phone. Sign up later and they move to your account.
            </p>
          )}
        </>

      <p className="mt-6 text-center text-sm text-gray-400">
        No account yet?{' '}
        <Link to="/register" className="font-semibold text-accent">
          Sign up
        </Link>
      </p>
    </div>
  )
}

// Small translation of the most common auth errors.
function přelozChybu(msg) {
  if (msg.includes('Invalid login')) return 'Wrong email or password.'
  if (msg.includes('Email not confirmed'))
    return 'Email not confirmed yet (check your inbox).'
  return msg
}
