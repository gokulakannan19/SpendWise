import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sections } from './pages'

export default function Dashboard() {
  return (
    <>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <section className="relative mt-6 overflow-hidden rounded-2xl bg-linear-to-br from-violet-700 to-indigo-500 px-6 py-10 text-white lg:p-12">
        <h2 className="text-3xl font-bold tracking-tight lg:text-4xl">Welcome to SpendWise</h2>
        <p className="mt-3 max-w-sm text-violet-100">
          Your personal space to track spending, plan budgets, and save for your goals.
        </p>
        <svg aria-hidden="true" viewBox="0 0 260 200" className="absolute top-0 right-4 hidden h-full w-1/3 lg:block">
          <circle cx="135" cy="100" r="96" fill="white" opacity=".09" />
          <g transform="rotate(14 140 95)">
            <rect x="75" y="33" width="162" height="102" rx="14" fill="#a5b4fc" />
            <path d="M75 52h162v19H75z" fill="#6366f1" />
          </g>
          <g transform="rotate(-12 120 116)">
            <rect x="34" y="66" width="172" height="108" rx="14" fill="#ede9fe" />
            <rect x="51" y="87" width="29" height="21" rx="5" fill="#fbbf24" />
            <path d="M55 144h49m-49 12h28" stroke="#a78bfa" strokeWidth="6" strokeLinecap="round" />
            <circle cx="158" cy="143" r="14" fill="#8b5cf6" />
            <circle cx="175" cy="143" r="14" fill="#6366f1" opacity=".8" />
          </g>
        </svg>
      </section>
      <h2 className="mt-9 mb-4 text-lg font-semibold">Quick access</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {sections.map(({ path, title, description, icon: Icon, color }) => (
          <Link key={path} to={path} className="panel flex items-center gap-4 p-5 transition-colors hover:border-violet-400 dark:hover:border-violet-400">
            <Icon className={`size-12 shrink-0 rounded-xl p-3 ${color}`} />
            <div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{description}</p>
            </div>
            <ChevronRight className="ml-auto shrink-0 text-slate-400" size={18} />
          </Link>
        ))}
      </div>
    </>
  )
}
