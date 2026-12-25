import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import TransactionForm from './components/TransactionForm'
import type { TransactionType } from './types/database'
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Bus, CalendarDays, Ellipsis,
  PiggyBank, Plus, ReceiptText, ShoppingBag, Utensils, Wallet,
} from 'lucide-react'
import {
  balance, breakdown, formatINR, income, monthlyBudget, recentTransactions,
  remaining, savings, spent, today, utilization,
} from './dashboardData'

const cards = [
  { label: 'Available Balance', value: balance, icon: Wallet, color: 'bg-white/20 text-white', featured: true },
  { label: 'Total Income', value: income, icon: ArrowDownLeft, color: 'bg-emerald-100 text-emerald-700' },
  { label: 'Total Expenses', value: spent, icon: ArrowUpRight, color: 'bg-rose-100 text-rose-700' },
  { label: 'Savings', value: savings, icon: PiggyBank, color: 'bg-amber-100 text-amber-700' },
]

const categoryStyles = {
  Bills: { icon: ReceiptText, color: 'bg-violet-500' },
  Food: { icon: Utensils, color: 'bg-orange-400' },
  Shopping: { icon: ShoppingBag, color: 'bg-pink-400' },
  Travel: { icon: Bus, color: 'bg-sky-500' },
  Other: { icon: Ellipsis, color: 'bg-teal-500' },
}

function SummaryCards() {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {cards.map(({ label, value, icon: Icon, color, featured }) => (
        <div key={label} className={`p-4 xl:p-5 ${featured ? 'rounded-2xl bg-linear-to-br from-violet-600 to-indigo-600 text-white' : 'panel'}`}>
          <dt className="flex flex-col gap-2 text-xs font-medium sm:flex-row sm:items-center xl:text-sm">
            <Icon className={`size-9 shrink-0 rounded-xl p-2 ${color}`} />
            {label}
          </dt>
          <dd className="mt-3 text-xl font-bold tracking-tight sm:text-2xl xl:text-3xl">
            {formatINR(value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function MonthlyBudget() {
  return (
    <section className="panel p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Monthly Budget</h2>
        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-800">
          {utilization}% used
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold">{formatINR(monthlyBudget)}</p>
      <div className="my-4 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-full rounded-full bg-violet-600" style={{ width: `${utilization}%` }} />
      </div>
      <div className="flex justify-between text-sm text-slate-600 dark:text-slate-300">
        <p>Spent <strong className="block">{formatINR(spent)}</strong></p>
        <p className="text-right">Remaining <strong className="block text-emerald-700 dark:text-emerald-400">{formatINR(remaining)}</strong></p>
      </div>
    </section>
  )
}

interface QuickActionsProps {
  userId: string
  categoriesReady: boolean
}

function QuickActions({ userId, categoriesReady }: QuickActionsProps) {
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
        <button className="flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-violet-600 py-3 text-white hover:bg-violet-700"
          disabled={!categoriesReady} onClick={() => openForm('expense')}>
          <Plus size={16} /> Add Expense
        </button>
        <button className="flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-violet-100 py-3 text-violet-800 hover:bg-violet-200"
          disabled={!categoriesReady} onClick={() => openForm('income')}>
          <Plus size={16} /> Add Income
        </button>
      </div>
      <p role="status" className="mt-3 text-center text-sm empty:hidden">{message}</p>
      {initialType && (
        <TransactionForm userId={userId} initialType={initialType}
          onClose={() => setInitialType(null)}
          onSaved={type => {
            setInitialType(null)
            setMessage(type === 'income' ? 'Income saved.' : 'Expense saved.')
          }}
        />
      )}
      <Link to="/transactions" className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2 text-sm font-medium hover:text-violet-500 dark:border-slate-700">
        View Transactions <ArrowRight size={16} />
      </Link>
    </section>
  )
}

function SpendingBreakdown() {
  return (
    <section className="panel flex flex-col p-5">
      <h2 className="font-semibold">Spending Breakdown</h2>
      <ul className="mt-5 flex flex-1 flex-col justify-between gap-5">
        {breakdown.map(({ category, amount, percentage }) => {
          const { icon: Icon, color } = categoryStyles[category]
          return (
            <li key={category} className="flex items-center gap-3 text-sm">
              <Icon className="size-9 rounded-xl bg-slate-100 p-2 dark:bg-slate-800" />
              <div className="flex-1">
                <div className="mb-2 flex justify-between font-medium">
                  <span>{category}</span>
                  <span>{formatINR(amount)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${percentage}%` }} />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RecentTransactions() {
  return (
    <section className="panel p-5">
      <h2 className="mb-2 font-semibold">Recent Transactions</h2>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {recentTransactions.map(({ description, category, date, type, amount }) => {
          const isIncome = type === 'income'
          return (
            <li key={description} className="flex items-center gap-3 py-3 text-sm last:pb-0">
              {isIncome
                ? <ArrowDownLeft className="size-9 shrink-0 rounded-full bg-emerald-100 p-2 text-emerald-700" />
                : <ArrowUpRight className="size-9 shrink-0 rounded-full bg-rose-100 p-2 text-rose-700" />}
              <div className="flex-1 lg:grid lg:grid-cols-3 lg:items-center">
                <p className="font-medium">{description}</p>
                <span className="text-xs text-slate-500 lg:text-sm dark:text-slate-400">{category}</span>
                <span className="ml-2 text-xs text-slate-500 lg:ml-0 lg:text-sm dark:text-slate-400">
                  {date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </span>
              </div>
              <span className={`font-semibold ${isIncome ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                <span className="sr-only">{type} </span>
                {isIncome ? '+' : '-'}{formatINR(amount)}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

interface DashboardProps extends QuickActionsProps {
  themeToggle: ReactNode
}

export default function Dashboard({ themeToggle, userId, categoriesReady }: DashboardProps) {
  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome back!</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <CalendarDays size={16} />
            {today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </p>
        </div>
        {themeToggle}
      </header>
      <SummaryCards />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="grid gap-5">
          <MonthlyBudget />
          <QuickActions userId={userId} categoriesReady={categoriesReady} />
        </div>
        <SpendingBreakdown />
      </div>
      <RecentTransactions />
    </div>
  )
}
