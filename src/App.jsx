// Hlavní komponenta — routování (přepínání obrazovek) a ochrana stránek.
import { useEffect } from 'react'
import { Navigate, Route, Routes, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import BottomNav from './components/BottomNav'
import Onboarding from './components/Onboarding'
import Tutorial from './components/Tutorial'
import Login from './pages/Login'
import Register from './pages/Register'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import BuildWorkout from './pages/BuildWorkout'
import SplitEditor from './pages/SplitEditor'
import ActiveWorkout from './pages/ActiveWorkout'
import History from './pages/History'
import Stats from './pages/Stats'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Nutrition from './pages/Nutrition'
import Weight from './pages/Weight'
import WorkoutDetail from './pages/WorkoutDetail'
import ExerciseDetail from './pages/ExerciseDetail'
import RankGallery from './pages/RankGallery'
import RankPreview from './pages/RankPreview'

// Nová obrazovka má začínat nahoře. Prohlížeč si jinak drží pozici rolování
// z předchozí stránky — odrolovaný dashboard tak otevřel trénink někde
// uprostřed seznamu cviků, místo u jeho názvu.
// POP (tlačítko zpět) necháváme být: tam chce člověk zpátky tam, kde přestal.
function ScrollToTop() {
  const { pathname } = useLocation()
  const navType = useNavigationType()
  useEffect(() => {
    if (navType === 'POP') return
    window.scrollTo(0, 0)
  }, [pathname, navType])
  return null
}

// "Strážce" chráněných stránek: bez přihlášení přesměruje na /login.
function RequireAuth({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="p-6 text-ink2">Loading…</p>
  if (!session) return <Navigate to="/login" replace />
  return children
}

// Layout sekcí: obsah stránky + spodní navigační lišta (s odsazením, ať ji
// obsah nezakryje). Rozcestník ji záměrně nepoužívá — je čistě celoobrazovkový.
// Během aktivního tréninku lištu skrýváme, ať uživatel omylem neodejde z rozdělaného
// tréninku a nepletl se „+" se „Start workout".
function ProtectedLayout() {
  const { pathname } = useLocation()
  // Editor splitu má vlastní lištu s uložením dole — spodní navigace by ji
  // překryla a odvedla z rozdělané úpravy.
  // Obrazovky s vlastní spodní lištou akce (dock): dvě lišty nad sebou by
  // ubraly místo a palec by nevěděl, která je hlavní.
  const hideNav = pathname === '/workout/active' || pathname === '/workout/new' || pathname.startsWith('/split/')
  return (
    <RequireAuth>
      {/* Odsazení musí počítat i se safe-area: lišta si ji přičítá ke své
          výšce, takže samotné pb-28 na iPhonu nestačilo a poslední tlačítko
          stránky (Delete account v Profilu) zalezlo pod ikony a nešlo ťuknout. */}
      <div className={`min-h-full ${hideNav ? '' : 'pb-[calc(88px+env(safe-area-inset-bottom))]'}`}>
        {/* Klíč = cesta → při přepnutí sekce se obsah plynule přehraje,
            zatímco spodní lišta zůstává na místě (necuká). */}
        <div key={pathname} className="route-view">
          <Outlet />
        </div>
        {!hideNav && <BottomNav />}
      </div>
    </RequireAuth>
  )
}

export default function App() {
  return (
    <>
      {/* Pruh pod hodinkami v barvě tématu (viz .status-scrim v index.css). */}
      <div className="status-scrim" aria-hidden="true" />
      <ScrollToTop />
      <Routes>
      {/* Veřejné stránky */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      {/* Veřejný náhled designu ranků (bez přihlášení) */}
      <Route path="/rank-preview" element={<RankPreview />} />

      {/* Rozcestník + Výživa + Váha — bez spodní lišty (lišta patří jen do Tréninku) */}
      <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
      <Route path="/nutrition" element={<RequireAuth><Nutrition /></RequireAuth>} />
      <Route path="/weight" element={<RequireAuth><Weight /></RequireAuth>} />

      {/* Chráněné sekce (jen po přihlášení) — se spodní lištou */}
      <Route element={<ProtectedLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/workout/new" element={<BuildWorkout />} />
        <Route path="/split/new" element={<SplitEditor />} />
        <Route path="/split/:id" element={<SplitEditor />} />
        <Route path="/workout/active" element={<ActiveWorkout />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<WorkoutDetail />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/exercise/:name" element={<ExerciseDetail />} />
        <Route path="/ranks" element={<RankGallery />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      {/* Cokoli neznámého → domů */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Uvítací onboarding pro nový účet (sám se skryje, když už proběhl) */}
      <Onboarding />
      {/* Průvodce appkou — nastoupí až po onboardingu, jednou na účet */}
      <Tutorial />
    </>
  )
}
