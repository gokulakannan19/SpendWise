import { useState } from 'react'
import { LayoutDashboard, Moon, Sun, Wallet } from 'lucide-react'
import { Navigate, NavLink, Route, Routes, useMatch } from 'react-router-dom'
import Dashboard from './Dashboard'
import { sections, settings } from './pages'

const placeholders = [...sections, settings]
const navigation = [
  { path: '/', title: 'Dashboard', icon: LayoutDashboard },
  ...placeholders,
]

function prefersDarkMode() {
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme) return savedTheme === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export default function App() {
  const [darkMode, setDarkMode] = useState(prefersDarkMode)
  const isDashboard = useMatch('/')

  function toggleTheme() {
    setDarkMode(!darkMode)
    localStorage.setItem('theme', darkMode ? 'light' : 'dark')
  }

  const themeToggle = (
    <button
      className={isDashboard ? 'panel cursor-pointer p-3 hover:text-violet-500' : 'nav-link flex-none cursor-pointer p-3'}
      onClick={toggleTheme}
      aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
    >
      {darkMode ? <Sun size={20} /> : <Moon size={20} />}
      {!isDashboard && <span className="hidden md:inline">{darkMode ? 'Light' : 'Dark'} mode</span>}
    </button>
  )

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-dvh bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 md:fixed md:inset-y-0 md:w-60 md:flex-col md:items-stretch md:border-r md:border-b-0 md:py-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-xl font-bold tracking-tight md:pl-3">
            <Wallet className="size-10 rounded-xl bg-violet-600 p-2 text-white" />
            SpendWise
          </div>
          <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:static md:mt-10 md:flex-1 md:flex-col md:gap-2 md:border-0 dark:border-slate-800 dark:bg-slate-900">
            {navigation.map(({ path, title, icon: Icon }) => (
              <NavLink key={path} to={path} className="nav-link" aria-label={title}>
                <Icon size={20} aria-hidden="true" />
                <span className="max-[420px]:hidden">{title}</span>
              </NavLink>
            ))}
          </nav>
          {!isDashboard && themeToggle}
        </header>
        <main className="px-5 pt-7 pb-28 md:ml-60 md:p-10">
          <div className="mx-auto max-w-5xl">
            <Routes>
              <Route path="/" element={<Dashboard themeToggle={themeToggle} />} />
              {placeholders.map(({ path, title, icon: Icon, color, description }) => (
                <Route key={path} path={path} element={
                  <>
                    <h1 className="text-2xl font-bold">{title}</h1>
                    <section className="panel mt-6 px-5 py-16 text-center">
                      <Icon className={`mx-auto size-14 rounded-2xl p-3 ${color}`} />
                      <h2 className="mt-5 text-lg font-semibold">Coming soon</h2>
                      <p className="mt-2 text-slate-600 dark:text-slate-400">{description}</p>
                    </section>
                  </>
                } />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  )
}
