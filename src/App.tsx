import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { LayoutDashboard, LogOut, Moon, Sun, Wallet } from 'lucide-react'
import { Navigate, NavLink, Outlet, Route, Routes, useMatch } from 'react-router-dom'
import { sections, settings } from './pages'
import AuthForm from './pages/AuthForm'
import OfflineBanner from './components/OfflineBanner'
import { useOnlineStatus } from './useOnlineStatus'
import { supabase } from './services/supabase'

const Dashboard = lazy(() => import('./Dashboard'))
const UpdateNotice = lazy(() => import('./components/UpdateNotice'))
const Settings = lazy(() => import('./pages/Settings'))
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'))
const AccountSettings = lazy(() => import('./components/AccountSettings'))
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
  const online = useOnlineStatus()
  const [userId, setUserId] = useState<string | null>()
  const [sessionError, setSessionError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null)
  const signedIn = Boolean(userId)
  const isDashboard = useMatch('/')
  const isReset = useMatch('/reset-password')
  const isPrivacy = useMatch('/privacy')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // A failed refresh can also produce a null initial session.
      if (event === 'INITIAL_SESSION' && !session) return
      setUserId(session?.user.id ?? null)
      if (!session) setRecoveryUserId(null)
      if (event === 'PASSWORD_RECOVERY' && session && window.location.pathname === '/reset-password') {
        setRecoveryUserId(session.user.id)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (userId !== undefined || !online) return
    let active = true
    setSessionError(false)
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return
        if (error) setSessionError(true)
        else setUserId(data.session?.user.id ?? null)
      })
      .catch(() => {
        if (active) setSessionError(true)
      })
    return () => {
      active = false
    }
  }, [userId, online, retry])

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
        {!online && !signedIn && <OfflineBanner />}
        {isPrivacy ? (
          <Suspense fallback={<p role="status">Loading privacy policy...</p>}>
            <PrivacyPolicy signedIn={signedIn} themeToggle={themeToggle} />
          </Suspense>
        ) : userId === undefined && sessionError && online ? (
          <p role="alert" className="p-6 text-center">
            Could not restore your session. Check your connection.{' '}
            <button className="cursor-pointer underline" onClick={() => setRetry(retry + 1)}>
              Retry
            </button>
          </p>
        ) : userId === undefined ? (
          <p role="status" className="grid min-h-dvh place-items-center">
            {online ? 'Checking your session...' : 'Reconnect to check your session.'}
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
  const online = useOnlineStatus()
  const isDashboard = useMatch('/')
  const [dashboardMonth, setDashboardMonth] = useState(() => new Date())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [categoriesReady, setCategoriesReady] = useState(false)
  const [setupError, setSetupError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!online || categoriesReady) return
    let active = true
    setSetupError('')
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
  }, [userId, attempt, online, categoriesReady])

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
          disabled={busy || !online}
          onClick={logout}
        >
          <LogOut size={20} />
          {busy ? 'Logging out...' : 'Log out'}
        </button>
      </header>
      <main className="md:ml-60">
        {!online && <OfflineBanner />}
        <div className="mx-auto max-w-5xl px-5 pt-7 pb-28 md:box-content md:p-10">
          {!online && <p className="mb-4 text-sm">Previously loaded data may be out of date.</p>}
          {setupError && (
            <p role="alert" className="mb-4 text-rose-700 dark:text-rose-300">
              {setupError}{' '}
              <button
                disabled={!online}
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
                  <Suspense fallback={<p role="status">Loading account settings...</p>}>
                    <AccountSettings userId={userId} />
                  </Suspense>
                  {online && !categoriesReady && !setupError && <p role="status">Setting up categories...</p>}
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
                    online && !setupError && <p role="status">Setting up categories...</p>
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
