import { useEffect, useState } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import BudgetCard from '../components/BudgetCard'
import BudgetForm from '../components/BudgetForm'
import { formatINR, monthKey, toPaise } from '../dashboardData'
import { deleteBudget, getBudgets } from '../services/budgets'
import { getCategories } from '../services/categories'
import { getDashboardData } from '../services/dashboard'
import type { Budget, Category } from '../types/database'

interface BudgetsProps {
  userId: string
  month: Date
  onMonthChange: (month: Date) => void
}

interface MonthlyData {
  budgets: Budget[]
  categories: Category[]
  spent: bigint
  spending: Map<string, bigint>
}

export default function Budgets({ userId, month, onMonthChange }: BudgetsProps) {
  const online = useOnlineStatus()
  const [data, setData] = useState<MonthlyData | null>(null)
  const [form, setForm] = useState<Budget | 'new' | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!online) return
    const controller = new AbortController()
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [budgets, categories, summary] = await Promise.all([
          getBudgets(month.getMonth() + 1, month.getFullYear()),
          getCategories(userId),
          getDashboardData(userId, month, controller.signal, true),
        ])
        if (!controller.signal.aborted) {
          setData({
            budgets,
            categories: categories.filter((item) => item.type === 'expense'),
            spent: summary.spent,
            spending: new Map(summary.breakdown.map((item) => [item.id, item.amount])),
          })
        }
      } catch (error) {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : 'Could not load budgets.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [userId, month, refresh, online])

  async function remove(budget: Budget, title: string) {
    if (!window.confirm(`Delete ${title} (${formatINR(toPaise(budget.amount))}) for ${monthKey(month)}?`))
      return
    setDeleting(true)
    setMessage('')
    try {
      await deleteBudget(budget.id)
      setMessage('Budget deleted.')
      setRefresh((value) => value + 1)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not delete budget.')
    } finally {
      setDeleting(false)
    }
  }

  function renderCard(budget?: Budget) {
    const id = budget?.category_id
    const title = id
      ? (data?.categories.find((item) => item.id === id)?.name ?? 'Expense category')
      : 'Monthly Budget'
    const spent = id ? data?.spending.get(id) : data?.spent
    return (
      <BudgetCard key={budget?.id} title={title} budget={budget} spent={spent ?? 0n}>
        {budget && (
          <div className="flex">
            <button
              className="cursor-pointer p-3 hover:text-violet-500"
              aria-label={`Edit ${title}`}
              disabled={!online || deleting}
              onClick={() => setForm(budget)}
            >
              <Pencil size={17} />
            </button>
            <button
              className="cursor-pointer p-3 text-rose-600 dark:text-rose-400"
              aria-label={`Delete ${title}`}
              disabled={!online || deleting}
              onClick={() => remove(budget, title)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        )}
      </BudgetCard>
    )
  }

  const categoryBudgets = data?.budgets.filter((item) => item.category_id !== null) ?? []
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Budgets</h1>
          <input
            type="month"
            aria-label="Budget month"
            min="1900-01"
            max="2100-12"
            disabled={!online || deleting}
            className="mt-2 bg-transparent dark:scheme-dark"
            value={monthKey(month)}
            onChange={(event) => {
              const input = event.target
              if (!input.value || !input.validity.valid) return
              const [year, number] = input.value.split('-')
              onMonthChange(new Date(Number(year), Number(number) - 1, 1))
              setMessage('')
            }}
          />
        </div>
        <button
          disabled={!online || !data || loading || !!error || deleting}
          onClick={() => setForm('new')}
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
        >
          <Plus size={16} /> Add Budget
        </button>
      </header>
      {message && (
        <p role="status" className="text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}{' '}
          <button
            disabled={!online}
            className="cursor-pointer underline"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Retry
          </button>
        </p>
      )}
      {online && loading && <p role="status">Loading budgets...</p>}
      {data && !loading && !error && (
        <>
          {renderCard(data.budgets.find((item) => item.category_id === null))}
          <h2 className="text-lg font-semibold">Category budgets</h2>
          {categoryBudgets.length ? (
            <div className="grid items-start gap-4 lg:grid-cols-2">{categoryBudgets.map(renderCard)}</div>
          ) : (
            <p className="panel p-5">No category budgets yet. Use Add Budget to set an expense limit.</p>
          )}
        </>
      )}
      {data && form && (
        <BudgetForm
          month={month}
          categories={data.categories}
          budget={form === 'new' ? undefined : form}
          onClose={() => setForm(null)}
          onSaved={(selected) => {
            setForm(null)
            setMessage('Budget saved.')
            onMonthChange(selected)
            setRefresh((value) => value + 1)
          }}
        />
      )}
    </div>
  )
}
