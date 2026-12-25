import { useEffect, useRef, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { useOnlineStatus } from '../useOnlineStatus'
import OfflineBanner from './OfflineBanner'
import { nextRunDate } from '../recurrence'
import { getCategories } from '../services/categories'
import {
  deleteRecurringTransaction,
  getRecurringTransactions,
  recordRecurringTransaction,
  toggleRecurringTransaction,
} from '../services/recurringTransactions'
import { displayDate } from '../services/transactions'
import type { Category, RecurringTransaction } from '../types/database'
import RecurringTransactionForm from './RecurringTransactionForm'

const formatAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format

interface Recording {
  item: RecurringTransaction
  category: string
  following: string | null
}

export default function RecurringTransactions({ userId }: { userId: string }) {
  const online = useOnlineStatus()
  const [categories, setCategories] = useState<Category[]>([])
  const [rows, setRows] = useState<RecurringTransaction[]>([])
  const [upcoming, setUpcoming] = useState(false)
  const [editing, setEditing] = useState<RecurringTransaction | 'new' | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [recording, setRecording] = useState<Recording | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!online) return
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
  }, [userId, refresh, online])

  useEffect(() => {
    if (recording) dialog.current?.showModal()
  }, [recording])

  function reload() {
    setEditing(null)
    setMessage('')
    setRefresh((value) => value + 1)
  }

  function review(item: RecurringTransaction, category: string) {
    setMessage('')
    try {
      if (item.end_date && item.next_run_date > item.end_date) {
        throw new Error('The scheduled date is after the end date. Edit the schedule before recording.')
      }
      const next = nextRunDate(item.next_run_date, item.frequency, item.start_date)
      const following = item.end_date && next > item.end_date ? null : next
      setRecording({ item, category, following })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not calculate the next run.')
    }
  }

  async function record() {
    if (busy || !recording) return
    setBusy(true)
    try {
      await recordRecurringTransaction(recording.item)
      reload()
      setMessage(`Transaction recorded for ${displayDate(recording.item.next_run_date)}.`)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not record this transaction.')
    } finally {
      setRecording(null)
      setBusy(false)
    }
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
    setMessage('')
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
          disabled={!online || loading || busy || !!error}
          onClick={() => setEditing('new')}
        >
          Add recurring transaction
        </button>
      </header>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Record one scheduled payment at a time. Nothing is recorded automatically.
      </p>
      {message && (
        <p role="status" className="text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={upcoming} onChange={(event) => setUpcoming(event.target.checked)} />
        Upcoming only
      </label>
      {loading ? (
        online && <p role="status">Loading recurring transactions...</p>
      ) : error ? (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}{' '}
          <button disabled={!online} className="cursor-pointer underline" onClick={reload}>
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
            const lastRecorded = item.last_recorded_date
            const finished = lastRecorded && item.next_run_date <= lastRecorded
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
                    {item.frequency} · {finished ? 'Finished' : item.is_active ? 'Active' : 'Inactive'}
                  </p>
                  {finished ? (
                    `Last recorded: ${displayDate(lastRecorded)}`
                  ) : (
                    <>
                      Next run: <time dateTime={item.next_run_date}>{displayDate(item.next_run_date)}</time>
                    </>
                  )}
                </div>
                <div
                  className={`col-start-2 row-start-1 text-right xl:col-auto xl:row-auto ${item.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-300'}`}
                >
                  <p className="font-semibold tabular-nums">{formatAmount(item.amount)}</p>
                  <p className="text-xs capitalize">{item.type}</p>
                </div>
                <div className="col-span-full flex flex-wrap items-center justify-end xl:col-auto">
                  {item.is_active && (
                    <button
                      className="cursor-pointer rounded-xl bg-violet-600 px-3 py-2 font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                      disabled={busy || !online}
                      onClick={() => review(item, category?.name ?? 'Unknown category')}
                    >
                      Record Now
                    </button>
                  )}
                  {!finished && (
                    <button
                      className="cursor-pointer p-3 font-semibold text-violet-700 dark:text-violet-300"
                      disabled={busy || !online}
                      onClick={() => change(item, 'toggle')}
                    >
                      {item.is_active ? 'Pause' : 'Resume'}
                    </button>
                  )}
                  <button
                    className="cursor-pointer p-3"
                    aria-label={`Edit ${title}`}
                    disabled={busy || !online}
                    onClick={() => setEditing(item)}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    className="cursor-pointer p-3 text-rose-600 dark:text-rose-400"
                    aria-label={`Delete ${title}`}
                    disabled={busy || !online}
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
      {recording && (
        <dialog
          ref={dialog}
          aria-labelledby="record-title"
          onCancel={(event) => (busy ? event.preventDefault() : setRecording(null))}
          className="panel m-auto max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto wrap-anywhere p-5 text-inherit shadow-lg backdrop:bg-slate-950/50"
        >
          {!online && <OfflineBanner />}
          <h2 id="record-title" className="text-xl font-bold">
            Record transaction?
          </h2>
          <div className="space-y-2 text-sm">
            <p>
              Type: <span className="capitalize">{recording.item.type}</span>
            </p>
            <p>
              Amount: <strong>{formatAmount(recording.item.amount)}</strong>
            </p>
            <p>Category: {recording.category}</p>
            <p>Description: {recording.item.description || 'Not specified'}</p>
            <p>Scheduled date: {displayDate(recording.item.next_run_date)}</p>
            <p className="text-slate-600 dark:text-slate-400">
              {recording.following
                ? `Next run: ${displayDate(recording.following)}`
                : 'This is the final occurrence.'}
            </p>
          </div>
          <div className="flex justify-end gap-5 font-medium">
            <button className="cursor-pointer" disabled={busy} onClick={() => setRecording(null)}>
              Cancel
            </button>
            <button
              className="cursor-pointer rounded-xl bg-violet-600 px-5 py-3 text-white hover:bg-violet-700 disabled:opacity-60"
              disabled={busy || !online}
              onClick={record}
            >
              {busy ? 'Recording...' : 'Confirm'}
            </button>
          </div>
        </dialog>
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
