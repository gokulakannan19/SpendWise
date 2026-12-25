import { useEffect, useState, type ReactNode } from 'react'
import { useOnlineStatus } from './useOnlineStatus'
import { Link } from 'react-router-dom'
import TransactionForm from './components/TransactionForm'
import type { Budget, TransactionType } from './types/database'
import BudgetCard from './components/BudgetCard'
import { getBudgets } from './services/budgets'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  PiggyBank,
  Plus,
  Tag,
  Wallet,
} from 'lucide-react'
import { formatINR, monthKey, moveMonth, summarizeSavings, type DashboardData } from './dashboardData'
import { getSavingsGoals } from './services/savingsGoals'
import { getDashboardData } from './services/dashboard'
import { displayDate } from './services/transactions'
import { icons } from './constants/categoryIcons'

function SummaryCards({ income, spent, balance }: DashboardData) {
  const cards = [
    {
      label: 'Monthly Balance',
      value: balance,
      icon: Wallet,
      color: 'bg-white/20 text-white',
      featured: true,
    },
    { label: 'Total Income', value: income, icon: ArrowDownLeft, color: 'bg-emerald-100 text-emerald-700' },
    { label: 'Total Expenses', value: spent, icon: ArrowUpRight, color: 'bg-rose-100 text-rose-700' },
    { label: 'Savings', value: null, icon: PiggyBank, color: 'bg-amber-100 text-amber-700' },
  ]
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {cards.map(({ label, value, icon: Icon, color, featured }) => (
        <div
          key={label}
          className={`p-4 xl:p-5 ${featured ? 'rounded-2xl bg-linear-to-br from-violet-600 to-indigo-600 text-white' : 'panel'}`}
        >
          <dt className="flex flex-col gap-2 text-xs font-medium sm:flex-row sm:items-center xl:text-sm">
            <Icon className={`size-9 shrink-0 rounded-xl p-2 ${color}`} />
            {label}
          </dt>
          <dd className="mt-3 wrap-anywhere text-xl font-bold tracking-tight sm:text-2xl">
            {value === null ? <SavingsSummary /> : formatINR(value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function SavingsSummary() {
  const [retry, setRetry] = useState(0)
  const [summary, setSummary] = useState<ReturnType<typeof summarizeSavings>>()
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setError('')
    getSavingsGoals()
      .then((goals) => {
        if (active) setSummary(summarizeSavings(goals))
      })
      .catch((error) => {
        if (active) setError(error instanceof Error ? error.message : 'Could not load savings.')
      })
    return () => {
      active = false
    }
  }, [retry])

  if (!summary) {
    return (
      <span className="block text-sm font-medium tracking-normal" role={error ? 'alert' : 'status'}>
        {error || 'Loading savings...'}{' '}
        {error && (
          <button className="cursor-pointer underline" onClick={() => setRetry(retry + 1)}>
            Retry
          </button>
        )}
      </span>
    )
  }
  return (
    <Link to="/goals">
      {formatINR(summary.total)}
      <span className="mt-1 block text-xs font-medium tracking-normal text-slate-600 dark:text-slate-400">
        {summary.active} active · {summary.completed} completed
      </span>
    </Link>
  )
}

function MonthlyTrends({ trends }: Pick<DashboardData, 'trends'>) {
  const peak = Math.max(...trends.flatMap((item) => [Number(item.income), Number(item.expense)]))
  return (
    <section className="panel p-5">
      <h2 className="font-semibold">Monthly Trends</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        {trends[0]?.label} to {trends.at(-1)?.label}
      </p>
      {peak === 0 ? (
        <p className="mt-4 text-sm">No transactions in these six months.</p>
      ) : (
        <div className="mt-4 grid grid-cols-[auto_1fr_1fr] gap-x-3 gap-y-3 text-xs tabular-nums">
          <span>Month</span>
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Income</span>
          <span className="font-semibold text-rose-700 dark:text-rose-300">Expenses</span>
          {trends.map((item) => (
            <div key={item.key} className="contents">
              <span>{item.label}</span>
              {(['income', 'expense'] as const).map((type) => (
                <div key={type} className="wrap-anywhere">
                  {formatINR(item[type])}
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      style={{ width: `${(Number(item[type]) / peak) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

interface QuickActionsProps {
  userId: string
  categoriesReady: boolean
}

function QuickActions({ userId, categoriesReady, onRefresh }: QuickActionsProps & { onRefresh: () => void }) {
  const [initialType, setInitialType] = useState<TransactionType | null>(null)
  const [message, setMessage] = useState('')

  function openForm(type: TransactionType) {
    setMessage('')
    setInitialType(type)
  }

  return (
    <section className="panel p-5">
      <h2 className="font-semibold">Quick Actions</h2>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold sm:text-sm [&_button:disabled]:opacity-60">
        <button
          className="flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-violet-600 py-3 text-white hover:bg-violet-700"
          disabled={!categoriesReady}
          onClick={() => openForm('expense')}
        >
          <Plus size={16} /> Add Expense
        </button>
        <button
          className="flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-violet-100 py-3 text-violet-800 hover:bg-violet-200"
          disabled={!categoriesReady}
          onClick={() => openForm('income')}
        >
          <Plus size={16} /> Add Income
        </button>
      </div>
      <p role="status" className="mt-3 text-center text-sm empty:hidden">
        {message}
      </p>
      {initialType && (
        <TransactionForm
          userId={userId}
          initialType={initialType}
          onClose={() => setInitialType(null)}
          onSaved={(type) => {
            setInitialType(null)
            setMessage(type === 'income' ? 'Income saved.' : 'Expense saved.')
            onRefresh()
          }}
        />
      )}
      <Link
        to="/transactions"
        className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2 text-sm font-medium hover:text-violet-500 dark:border-slate-700"
      >
        View Transactions <ArrowRight size={16} />
      </Link>
    </section>
  )
}

function SpendingBreakdown({ breakdown }: Pick<DashboardData, 'breakdown'>) {
  return (
    <section className="panel flex flex-col p-5">
      <h2 className="font-semibold">Spending Breakdown</h2>
      {!breakdown.length && <p className="mt-4 text-sm">No expenses recorded for this month.</p>}
      <ul className="mt-5 flex flex-col gap-5">
        {breakdown.map(({ id, name, icon, color, amount, percentage }) => {
          const Icon = icons[icon ?? 'Tag'] ?? Tag
          return (
            <li key={id} className="flex items-center gap-3 text-sm">
              <Icon
                className="size-9 shrink-0 rounded-xl bg-slate-100 p-2 dark:bg-slate-800"
                style={{ color: color ?? undefined }}
              />
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap justify-between gap-1 wrap-anywhere font-medium">
                  <span>
                    {name} ({percentage.toFixed(1)}%)
                  </span>
                  <span>{formatINR(amount)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{ width: `${percentage}%`, backgroundColor: color ?? undefined }}
                  />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RecentTransactions({ recent }: Pick<DashboardData, 'recent'>) {
  return (
    <section className="panel p-5">
      <h2 className="mb-2 font-semibold">Recent Transactions</h2>
      {!recent.length && (
        <p className="text-sm">No transactions this month. Add income or an expense to get started.</p>
      )}
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {recent.map(({ id, description, category, transaction_date, type, paise }) => {
          const isIncome = type === 'income'
          return (
            <li key={id} className="flex flex-wrap items-center gap-3 py-3 text-sm last:pb-0">
              {isIncome ? (
                <ArrowDownLeft className="size-9 shrink-0 rounded-full bg-emerald-100 p-2 text-emerald-700" />
              ) : (
                <ArrowUpRight className="size-9 shrink-0 rounded-full bg-rose-100 p-2 text-rose-700" />
              )}
              <div className="min-w-24 flex-1 wrap-anywhere lg:grid lg:grid-cols-3 lg:items-center">
                <p className="font-medium">{description || 'No description'}</p>
                <span className="text-xs text-slate-500 lg:text-sm dark:text-slate-400">{category.name}</span>
                <span className="ml-2 text-xs text-slate-500 lg:ml-0 lg:text-sm dark:text-slate-400">
                  {displayDate(transaction_date)}
                </span>
              </div>
              <span className={`font-semibold ${isIncome ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                {isIncome ? '+' : '-'}
                {formatINR(paise)}
                <span className="block text-right text-xs font-normal capitalize">{type}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function MonthlyBudget({ month, spent }: { month: Date; spent: bigint }) {
  const [retry, setRetry] = useState(0)
  const [budget, setBudget] = useState<Budget | null>()
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setError('')
    getBudgets(month.getMonth() + 1, month.getFullYear(), true)
      .then((items) => {
        if (active) setBudget(items[0] ?? null)
      })
      .catch((error) => {
        if (active) setError(error.message)
      })
    return () => {
      active = false
    }
  }, [month, retry])

  if (error)
    return (
      <p role="alert" className="panel p-5">
        {error}{' '}
        <button className="cursor-pointer underline" onClick={() => setRetry(retry + 1)}>
          Retry
        </button>
      </p>
    )
  if (budget === undefined)
    return (
      <p role="status" className="panel p-5">
        Loading budget...
      </p>
    )
  return (
    <BudgetCard title="Monthly Budget" budget={budget ?? undefined} spent={spent}>
      <Link
        to="/budgets"
        className="text-sm font-medium text-violet-700 hover:underline dark:text-violet-300"
      >
        {budget ? 'Manage budgets' : 'Set budget'}
      </Link>
    </BudgetCard>
  )
}

interface DashboardProps extends QuickActionsProps {
  themeToggle: ReactNode
  month: Date
  onMonthChange: (month: Date) => void
}

export default function Dashboard({
  themeToggle,
  userId,
  categoriesReady,
  month,
  onMonthChange,
}: DashboardProps) {
  const online = useOnlineStatus()
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  function reload() {
    setRefresh((value) => value + 1)
  }

  useEffect(() => {
    function onVisible() {
      if (navigator.onLine && document.visibilityState === 'visible') reload()
    }
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError('')
    if (!online) return
    getDashboardData(userId, month, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result)
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : 'Could not load dashboard.')
      })
    return () => controller.abort()
  }, [userId, month, refresh, online])

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome back!</h1>
          <fieldset disabled={!online} className="mt-1 flex items-center text-sm font-medium">
            <button
              aria-label="Previous month"
              className="cursor-pointer p-2 hover:text-violet-500"
              onClick={() => onMonthChange(moveMonth(month, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <input
              type="month"
              aria-label="Dashboard month"
              className="w-36 bg-transparent dark:scheme-dark"
              value={monthKey(month)}
              onChange={(event) => {
                const value = event.target.value
                if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return
                const [year, number] = value.split('-')
                onMonthChange(new Date(Number(year), Number(number) - 1, 1))
              }}
            />
            <button
              aria-label="Next month"
              className="cursor-pointer p-2 hover:text-violet-500"
              onClick={() => onMonthChange(moveMonth(month, 1))}
            >
              <ChevronRight size={18} />
            </button>
          </fieldset>
        </div>
        {themeToggle}
      </header>
      {!online ? null : data ? (
        <SummaryCards {...data} />
      ) : error ? (
        <p className="panel p-5 text-rose-700 dark:text-rose-300" role="alert">
          {error}{' '}
          <button className="cursor-pointer underline" onClick={reload}>
            Retry
          </button>
        </p>
      ) : (
        <p role="status" className="panel p-5">
          Loading dashboard...
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          {data && <MonthlyBudget month={month} spent={data.spent} />}
          {data && <MonthlyTrends trends={data.trends} />}
          <QuickActions userId={userId} categoriesReady={categoriesReady && online} onRefresh={reload} />
        </div>
        {data && <SpendingBreakdown breakdown={data.breakdown} />}
      </div>
      {data && <RecentTransactions recent={data.recent} />}
    </div>
  )
}
