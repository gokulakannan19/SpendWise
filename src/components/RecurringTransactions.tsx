import { useEffect, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { getCategories } from '../services/categories'
import {
  deleteRecurringTransaction,
  getRecurringTransactions,
  toggleRecurringTransaction,
} from '../services/recurringTransactions'
import { displayDate } from '../services/transactions'
import type { Category, RecurringTransaction } from '../types/database'
import RecurringTransactionForm from './RecurringTransactionForm'

const formatAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format

export default function RecurringTransactions({ userId }: { userId: string }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [rows, setRows] = useState<RecurringTransaction[]>([])
  const [upcoming, setUpcoming] = useState(false)
  const [editing, setEditing] = useState<RecurringTransaction | 'new' | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    Promise.all([getCategories(userId), getRecurringTransactions()])
      .then(([categories, rows]) => {
        if (!active) return
        setCategories(categories)
        setRows(rows)
      })
      .catch((error) => {
        if (active)
          setError(error instanceof Error ? error.message : 'Could not load recurring transactions.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId, refresh])

  function reload() {
    setEditing(null)
    setRefresh((value) => value + 1)
  }

  async function change(item: RecurringTransaction, action: 'delete' | 'toggle') {
    if (
      action === 'delete' &&
      !window.confirm(
        `Delete recurring ${item.type} "${item.description || formatAmount(item.amount)}"? This cannot be undone.`,
      )
    )
      return
    setBusy(true)
    try {
      if (action === 'delete') await deleteRecurringTransaction(item.id)
      else await toggleRecurringTransaction(item.id, !item.is_active)
      reload()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not change the recurring transaction.')
    } finally {
      setBusy(false)
    }
  }

  const today = new Date().toLocaleDateString('sv-SE')
  const visible = upcoming
    ? rows.filter(
        (item) =>
          item.is_active &&
          item.next_run_date >= today &&
          (!item.end_date || item.next_run_date <= item.end_date),
      )
    : rows

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Recurring transactions</h2>
        <button
          className="cursor-pointer rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
          disabled={loading || busy || !!error}
          onClick={() => setEditing('new')}
        >
          Add recurring transaction
        </button>
      </header>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        These schedules do not automatically add transactions to your history.
      </p>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={upcoming} onChange={(event) => setUpcoming(event.target.checked)} />
        Upcoming only
      </label>
      {loading ? (
        <p role="status">Loading recurring transactions...</p>
      ) : error ? (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}{' '}
          <button className="cursor-pointer underline" onClick={reload}>
            Retry
          </button>
        </p>
      ) : !visible.length ? (
        <p role="status" className="panel p-8 text-center">
          {upcoming
            ? 'No upcoming runs. Clear the filter to see all schedules.'
            : 'Add a recurring income or expense to plan your next payment.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => {
            const category = categories.find((category) => category.id === item.category_id)
            const title = item.description || category?.name || 'Recurring transaction'
            return (
              <li
                key={item.id}
                className="panel grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-sm xl:grid-cols-[2fr_1fr_auto_auto]"
              >
                <div className="wrap-anywhere">
                  <p className="font-semibold">{title}</p>
                  <p className="text-slate-600 dark:text-slate-400">{category?.name ?? 'Unknown category'}</p>
                </div>
                <div className="col-span-full xl:col-auto">
                  <p className="capitalize">
                    {item.frequency} · {item.is_active ? 'Active' : 'Inactive'}
                  </p>
                  Next run: <time dateTime={item.next_run_date}>{displayDate(item.next_run_date)}</time>
                </div>
                <div
                  className={`col-start-2 row-start-1 text-right xl:col-auto xl:row-auto ${item.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-300'}`}
                >
                  <p className="font-semibold tabular-nums">{formatAmount(item.amount)}</p>
                  <p className="text-xs capitalize">{item.type}</p>
                </div>
                <div className="col-span-full flex justify-end xl:col-auto">
                  <button
                    className="cursor-pointer p-3 font-semibold text-violet-700 dark:text-violet-300"
                    disabled={busy}
                    onClick={() => change(item, 'toggle')}
                  >
                    {item.is_active ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    className="cursor-pointer p-3"
                    aria-label={`Edit ${title}`}
                    disabled={busy}
                    onClick={() => setEditing(item)}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    className="cursor-pointer p-3 text-rose-600 dark:text-rose-400"
                    aria-label={`Delete ${title}`}
                    disabled={busy}
                    onClick={() => change(item, 'delete')}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editing && (
        <RecurringTransactionForm
          transaction={editing === 'new' ? undefined : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </section>
  )
}
