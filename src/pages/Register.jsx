// Obrazovka registrace nového účtu.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { TrophyIcon } from '../components/icons'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setLoading(true)
    const { data, error } = await register(email, password, username)
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    // Podle nastavení Supabase může být nutné potvrdit e-mail.
    if (data.session) navigate('/')
    else setInfo('Done! Check your email and confirm your registration.')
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
          <TrophyIcon size={30} />
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white">
          Create your <span className="text-gradient">account</span>
        </h1>
        <p className="mb-8 mt-1 text-gray-400">Start building your rank.</p>
      </div>

      <form onSubmit={handleSubmit} className="relative space-y-3 animate-fade-up" style={{ animationDelay: '60ms' }}>
        <input
          className="input"
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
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
          placeholder="Password (min. 6 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="text-sm text-accent">{error}</p>}
        {info && <p className="text-sm text-gold">{info}</p>}
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? 'Creating…' : 'Sign up'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-400">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-accent">
          Log in
        </Link>
      </p>
    </div>
  )
}
