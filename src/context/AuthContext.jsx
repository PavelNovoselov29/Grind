// =============================================================
//  AuthContext — "kontext" (sdílená paměť) o přihlášeném uživateli.
//  Díky němu kterákoli komponenta v appce ví, kdo je přihlášený,
//  a může volat login / register / logout.
// =============================================================
import { createContext, useContext, useEffect, useState } from 'react'
import { auth, loginAsGuest, LOCAL_MODE } from '../lib/backend'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null) // přihlašovací relace
  const [loading, setLoading] = useState(true) // než zjistíme stav

  useEffect(() => {
    // 1) Zjisti aktuální relaci hned po startu appky.
    //    .catch() je důležitý: kdyby volání selhalo (např. chybné klíče
    //    nebo placeholder bez .env), appka by jinak navždy visela na
    //    obrazovce "Načítám…". Takhle se aspoň dostane na přihlášení.
    auth
      .getSession()
      .then(({ data }) => {
        // Prohlížení bez přihlášení: v lokálním režimu, když nikdo není
        // přihlášený, automaticky pustíme „hosta" — uživatel jde rovnou
        // do appky a nemusí nic vyplňovat.
        if (!data.session && LOCAL_MODE) {
          setSession(loginAsGuest())
        } else {
          setSession(data.session)
        }
      })
      .catch((err) => console.error('Nepodařilo se načíst relaci:', err))
      .finally(() => setLoading(false))

    // 2) Naslouchej změnám (přihlášení / odhlášení) v reálném čase.
    const { data: listener } = auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    )

    // Úklid při zavření komponenty.
    return () => listener.subscription.unsubscribe()
  }, [])

  // Registrace, přihlášení a odhlášení — brána (backend.js) sama vybere,
  // jestli použít Supabase (online), nebo localStorage (lokálně).
  async function register(email, password, username) {
    return auth.register(email, password, username)
  }

  async function login(email, password) {
    return auth.login(email, password)
  }

  // Přihlášení Googlem — `credential` je ID token z tlačítka Googlu.
  async function loginWithGoogle(credential) {
    return auth.google(credential)
  }

  async function logout() {
    return auth.logout()
  }

  // Vstup jako host (prohlížení bez registrace) — jen lokální režim.
  function guest() {
    const s = loginAsGuest()
    setSession(s)
    return s
  }

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    isGuest: session?.user?.id === 'guest',
    register,
    login,
    loginWithGoogle,
    logout,
    guest,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Pomocný háček (hook), ať se kontext snadno používá: const { user } = useAuth()
export function useAuth() {
  return useContext(AuthContext)
}
