import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import OfflineBanner from './OfflineBanner'
import { frequencies } from '../recurrence'
import { createRecurringTransaction, updateRecurringTransaction } from '../services/recurringTransactions'
import type { Category, RecurringTransaction } from '../types/database'

interface Props {
  categories: Category[]
  transaction?: RecurringTransaction
  onClose: () => void
  onSaved: () => void
}

export default function RecurringTransactionForm({ categories, transaction, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const online = useOnlineStatus()
  const [type, setType] = useState(transaction?.type ?? 'expense')
  const [start, setStart] = useState(transaction?.start_date ?? new Date().toLocaleDateString('sv-SE'))
  const [next, setNext] = useState(transaction?.next_run_date ?? start)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const matching = categories.filter((category) => category.type === type)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setError('')
    try {
      const input = {
        type,
        amount: String(form.get('amount') ?? ''),
        category: matching.find((item) => item.id === form.get('category')),
        description: String(form.get('description') ?? ''),
        frequency: String(form.get('frequency') ?? ''),
        startDate: start,
        endDate: String(form.get('end') ?? ''),
        nextRunDate: next,
        isActive: form.get('status') === 'active',
      }
      if (transaction) await updateRecurringTransaction(transaction.id, input)
      else await createRecurringTransaction(input)
      onSaved()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the recurring transaction.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="recurring-title"
      onCancel={(event) => (saving ? event.preventDefault() : onClose())}
      className="panel m-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto p-5 text-inherit shadow-lg backdrop:bg-slate-950/50 sm:p-6"
    >
      {!online && <OfflineBanner />}
      <h2 id="recurring-title" className="text-xl font-bold">
        {transaction ? 'Edit recurring transaction' : 'Add recurring transaction'}
      </h2>
      <form onSubmit={save} className="transaction-form mt-5">
        <fieldset disabled={saving} className="grid min-w-0 gap-4 sm:grid-cols-2 [&_label]:min-w-0">
          <label>
            Type
            <select
              value={type}
              onChange={(event) => setType(event.target.value === 'income' ? 'income' : 'expense')}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label>
            Amount (INR)
            <input
              name="amount"
              inputMode="decimal"
              placeholder="0.00"
              required
              defaultValue={transaction?.amount}
            />
          </label>
          <label>
            Category
            <select key={type} name="category" required defaultValue={transaction?.category_id ?? ''}>
              <option value="">Select a category</option>
              {matching.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Frequency
            <select name="frequency" defaultValue={transaction?.frequency ?? 'monthly'}>
              {frequencies.map((frequency) => (
                <option key={frequency} value={frequency}>
                  {frequency.charAt(0).toUpperCase() + frequency.slice(1)}
                </option>
              ))}
            </select>
          </label>
          {!matching.length && (
            <p role="status" className="col-span-full">
              Add an {type} category in Settings first.
            </p>
          )}
          <label className="col-span-full">
            Description (optional)
            <input name="description" defaultValue={transaction?.description ?? ''} />
          </label>
          <label>
            Start date
            <input
              type="date"
              required
              value={start}
              onChange={(event) => {
                if (next === start) setNext(event.target.value)
                setStart(event.target.value)
              }}
            />
          </label>
          <label>
            End date (optional)
            <input name="end" type="date" min={start} defaultValue={transaction?.end_date ?? ''} />
          </label>
          <label>
            Next run date
            <input
              type="date"
              required
              min={start}
              value={next}
              onChange={(event) => setNext(event.target.value)}
            />
          </label>
          <label>
            Status
            <select name="status" defaultValue={transaction?.is_active === false ? 'inactive' : 'active'}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          {error && (
            <p role="alert" className="col-span-full text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="col-span-full flex justify-end gap-5 font-medium">
            <button type="button" className="cursor-pointer" onClick={onClose}>
              Cancel
            </button>
            <button
              disabled={!online || saving || !matching.length}
              className="cursor-pointer rounded-xl bg-violet-600 px-6 py-3 text-white hover:bg-violet-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
