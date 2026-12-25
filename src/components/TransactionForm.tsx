import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getCategories } from '../services/categories'
import { createTransaction } from '../services/transactions'
import type { Category, TransactionType } from '../types/database'

const paymentMethods = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Bank Transfer', 'Other']

interface TransactionFormProps {
  userId: string
  initialType: TransactionType
  onClose: () => void
  onSaved: (type: TransactionType) => void
}

export default function TransactionForm({ userId, initialType, onClose, onSaved }: TransactionFormProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [type, setType] = useState(initialType)
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const matching = categories?.filter((category) => category.type === type) ?? []

  useEffect(() => {
    dialog.current?.showModal()
    let active = true
    getCategories(userId)
      .then((items) => {
        if (active) setCategories(items)
      })
      .catch(() => {
        if (active) setLoadError('Could not load categories. Close and reopen the form to retry.')
      })
    return () => {
      active = false
    }
  }, [userId])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setError('')
    try {
      await createTransaction({
        type,
        amount: String(form.get('amount') ?? ''),
        category: matching.find((item) => item.id === form.get('category')),
        description: String(form.get('description') ?? ''),
        date: String(form.get('date') ?? ''),
        paymentMethod: String(form.get('paymentMethod') ?? ''),
      })
      onSaved(type)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the transaction.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="transaction-title"
      onCancel={(event) => (saving ? event.preventDefault() : onClose())}
      className="panel m-auto max-h-[90dvh] w-full max-w-md overflow-y-auto p-5 text-inherit shadow-lg backdrop:bg-slate-950/50 sm:p-6"
    >
      <h2 id="transaction-title" className="text-xl font-bold">
        Add transaction
      </h2>
      <form onSubmit={save} className="transaction-form mt-5">
        <fieldset disabled={saving} className="min-w-0 space-y-4">
          <label>
            Type
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value === 'income' ? 'income' : 'expense')
                setError('')
              }}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label>
            Amount (INR)
            <input name="amount" inputMode="decimal" placeholder="0.00" required />
          </label>
          <label>
            Category
            <select key={type} name="category" required disabled={!matching.length} defaultValue="">
              <option value="">Select a category</option>
              {matching.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {loadError && (
            <p role="alert" className="text-rose-700 dark:text-rose-300">
              {loadError}
            </p>
          )}
          {!categories && !loadError && <p role="status">Loading categories...</p>}
          {categories && !matching.length && <p role="status">Add an {type} category in Settings first.</p>}
          <label>
            Description (optional)
            <input name="description" />
          </label>
          <label>
            Transaction date (DD/MM/YYYY)
            <input
              name="date"
              required
              placeholder="DD/MM/YYYY"
              defaultValue={new Date().toLocaleDateString('en-GB')}
            />
          </label>
          <label>
            Payment method (optional)
            <select name="paymentMethod">
              <option value="">Not specified</option>
              {paymentMethods.map((method) => (
                <option key={method}>{method}</option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className="text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-5 pt-1 font-medium">
            <button type="button" className="cursor-pointer" onClick={onClose}>
              Cancel
            </button>
            <button
              disabled={saving || !matching.length}
              className="cursor-pointer rounded-xl bg-violet-600 px-6 py-3 text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
