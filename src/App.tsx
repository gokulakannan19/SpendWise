import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { LayoutDashboard, LogOut, Moon, Sun, Wallet, WifiOff } from 'lucide-react'
import { Navigate, NavLink, Outlet, Route, Routes, useMatch } from 'react-router-dom'
import { sections, settings } from './pages'
import AuthForm from './pages/AuthForm'
import { supabase } from './services/supabase'

const Dashboard = lazy(() => import('./Dashboard'))
const UpdateNotice = lazy(() => import('./components/UpdateNotice'))
const Settings = lazy(() => import('./pages/Settings'))
const Transactions = lazy(() => import('./pages/Transactions'))
const Budgets = lazy(() => import('./pages/Budgets'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Goals = lazy(() => import('./pages/Goals'))
const navigation = [{ path: '/', title: 'Dashboard', icon: LayoutDashboard }, ...sections, settings]

function prefersDarkMode() {
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme) return savedTheme === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export default function App() {
  const [darkMode, setDarkMode] = useState(prefersDarkMode)
  const [online, setOnline] = useState(navigator.onLine)
  const [userId, setUserId] = useState<string | null>()
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null)
  const signedIn = Boolean(userId)
  const isDashboard = useMatch('/')
  const isReset = useMatch('/reset-password')

  useEffect(() => {
    const updateConnection = () => setOnline(navigator.onLine)
    window.addEventListener('online', updateConnection)
    window.addEventListener('offline', updateConnection)
    return () => {
      window.removeEventListener('online', updateConnection)
      window.removeEventListener('offline', updateConnection)
    }
  }, [])

  useEffect(() => {
    // Supabase sends INITIAL_SESSION after restoring the stored session.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUserId(session?.user.id ?? null)
      if (!session) setRecoveryUserId(null)
      if (event === 'PASSWORD_RECOVERY' && session && window.location.pathname === '/reset-password') {
        setRecoveryUserId(session.user.id)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!isReset) setRecoveryUserId(null)
  }, [isReset])

  function toggleTheme() {
    setDarkMode(!darkMode)
    localStorage.setItem('theme', darkMode ? 'light' : 'dark')
  }

  const themeToggle = (
    <button
      className={
        isDashboard || !signedIn
          ? 'panel cursor-pointer p-3 hover:text-violet-500'
          : 'nav-link flex-none cursor-pointer p-3'
      }
      onClick={toggleTheme}
      aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
    >
      {darkMode ? <Sun size={20} /> : <Moon size={20} />}
      {!isDashboard && signedIn && (
        <span className="hidden md:inline">{darkMode ? 'Light' : 'Dark'} mode</span>
      )}
    </button>
  )

  const authLayout = (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="auth-card panel w-full max-w-md space-y-5 p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xl font-bold">
            <Wallet className="size-10 rounded-xl bg-violet-600 p-2 text-white" /> SpendWise
          </div>
          {themeToggle}
        </div>
        <Outlet />
      </div>
    </main>
  )

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-dvh bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
        <Suspense fallback={null}>
          <UpdateNotice online={online} />
        </Suspense>
        {!online ? (
          <main className="grid min-h-dvh place-items-center p-5">
            <section role="status" className="panel max-w-sm space-y-3 p-6 text-center">
              <WifiOff aria-hidden="true" className="mx-auto size-10 text-violet-600 dark:text-violet-300" />
              <h1 className="text-xl font-bold">SpendWise is offline</h1>
              <p>Reconnect to load your latest data. You can’t sign in or save changes while offline.</p>
            </section>
          </main>
        ) : userId === undefined ? (
          <p role="status" className="grid min-h-dvh place-items-center">
            Checking your session...
          </p>
        ) : (
          <Routes>
            <Route element={authLayout}>
              <Route
                path="/login"
                element={signedIn ? <Navigate to="/" replace /> : <AuthForm key="login" page="login" />}
              />
              <Route
                path="/signup"
                element={signedIn ? <Navigate to="/" replace /> : <AuthForm key="signup" page="signup" />}
              />
              <Route path="/forgot-password" element={<AuthForm key="forgot" page="forgot-password" />} />
              <Route
                path="/reset-password"
                element={
                  <AuthForm
                    key="reset"
                    page="reset-password"
                    recoveryReady={signedIn && userId === recoveryUserId}
                  />
                }
              />
            </Route>
            <Route
              path="*"
              element={
                userId ? (
                  <PrivateLayout key={userId} userId={userId} themeToggle={themeToggle} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
          </Routes>
        )}
      </div>
    </div>
  )
}

function PrivateLayout({ userId, themeToggle }: { userId: string; themeToggle: ReactNode }) {
  const isDashboard = useMatch('/')
  const [dashboardMonth, setDashboardMonth] = useState(() => new Date())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [categoriesReady, setCategoriesReady] = useState(false)
  const [setupError, setSetupError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    async function setupCategories() {
      try {
        const { createDefaultCategories } = await import('./services/categories')
        if (!active) return
        await createDefaultCategories(userId)
        if (active) setCategoriesReady(true)
      } catch (error) {
        if (active) setSetupError(error instanceof Error ? error.message : 'Could not set up categories.')
      }
    }
    setupCategories()
    return () => {
      active = false
    }
  }, [userId, attempt])

  async function logout() {
    setBusy(true)
    setError('')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) setError(error.message)
    } catch {
      setError('Could not log out. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 md:fixed md:inset-y-0 md:w-60 md:flex-col md:items-stretch md:border-r md:border-b-0 md:py-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-xl font-bold tracking-tight md:pl-3">
          <Wallet className="size-10 rounded-xl bg-violet-600 p-2 text-white" />
          SpendWise
        </div>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:static md:mt-10 md:flex-1 md:flex-col md:gap-2 md:border-0 dark:border-slate-800 dark:bg-slate-900"
        >
          {navigation.map(({ path, title, icon: Icon }) => (
            <NavLink key={path} to={path} className="nav-link" aria-label={title}>
              <Icon size={20} aria-hidden="true" />
              <span className="max-[420px]:hidden">{title}</span>
            </NavLink>
          ))}
        </nav>
        {!isDashboard && themeToggle}
        <button
          className="nav-link flex-none cursor-pointer px-2 disabled:opacity-60"
          disabled={busy}
          onClick={logout}
        >
          <LogOut size={20} />
          {busy ? 'Logging out...' : 'Log out'}
        </button>
      </header>
      <main className="px-5 pt-7 pb-28 md:ml-60 md:p-10">
        <div className="mx-auto max-w-5xl">
          {setupError && (
            <p role="alert" className="mb-4 text-rose-700 dark:text-rose-300">
              {setupError}{' '}
              <button
                className="cursor-pointer underline"
                onClick={() => {
                  setSetupError('')
                  setAttempt(attempt + 1)
                }}
              >
                Retry category setup
              </button>
            </p>
          )}
          {error && (
            <p role="alert" className="mb-4 text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <Routes>
            <Route
              path="/"
              element={
                <Suspense fallback={<p role="status">Loading dashboard...</p>}>
                  <Dashboard
                    themeToggle={themeToggle}
                    userId={userId}
                    categoriesReady={categoriesReady}
                    month={dashboardMonth}
                    onMonthChange={setDashboardMonth}
                  />
                </Suspense>
              }
            />
            <Route
              path={settings.path}
              element={
                <>
                  <h1 className="text-2xl font-bold">Settings</h1>
                  {!categoriesReady && !setupError && <p role="status">Setting up categories...</p>}
                  {categoriesReady && (
                    <Suspense fallback={<p role="status">Loading categories...</p>}>
                      <Settings userId={userId} />
                    </Suspense>
                  )}
                </>
              }
            />
            <Route
              path="/transactions"
              element={
                <Suspense fallback={<p role="status">Loading transactions...</p>}>
                  <Transactions userId={userId} />
                </Suspense>
              }
            />
            <Route
              path="/budgets"
              element={
                <Suspense fallback={<p role="status">Loading budgets...</p>}>
                  {categoriesReady ? (
                    <Budgets userId={userId} month={dashboardMonth} onMonthChange={setDashboardMonth} />
                  ) : (
                    !setupError && <p role="status">Setting up categories...</p>
                  )}
                </Suspense>
              }
            />
            <Route
              path="/analytics"
              element={
                <Suspense fallback={<p role="status">Loading analytics...</p>}>
                  <Analytics userId={userId} />
                </Suspense>
              }
            />
            <Route
              path="/goals"
              element={
                <Suspense fallback={<p role="status">Loading goals...</p>}>
                  <Goals />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </>
  )
}
