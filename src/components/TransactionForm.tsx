import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getCategories } from '../services/categories'
import { useOnlineStatus } from '../useOnlineStatus'
import OfflineBanner from './OfflineBanner'
import { createTransaction, displayDate, paymentMethods, updateTransaction } from '../services/transactions'
import type { Category, Transaction, TransactionType } from '../types/database'

interface TransactionFormProps {
  userId: string
  initialType: TransactionType
  transaction?: Transaction
  onClose: () => void
  onSaved: (type: TransactionType) => void
}

export default function TransactionForm({
  userId,
  initialType,
  transaction,
  onClose,
  onSaved,
}: TransactionFormProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const online = useOnlineStatus()
  const [retry, setRetry] = useState(0)
  // A retry after a lost response must not insert the same transaction twice.
  const [transactionId] = useState(() => transaction?.id ?? crypto.randomUUID())
  const [type, setType] = useState(initialType)
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? '')
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const matching = categories?.filter((category) => category.type === type) ?? []

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (!online) return
    let active = true
    setLoadError('')
    setCategories(null)
    getCategories(userId)
      .then((items) => {
        if (active) setCategories(items)
      })
      .catch(() => {
        if (active) setLoadError('Could not load categories. Check your connection.')
      })
    return () => {
      active = false
    }
  }, [userId, online, retry])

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
        category: matching.find((item) => item.id === categoryId),
        description: String(form.get('description') ?? ''),
        date: String(form.get('date') ?? ''),
        paymentMethod: String(form.get('paymentMethod') ?? ''),
      }
      if (transaction) await updateTransaction(transaction.id, input)
      else await createTransaction(input, transactionId)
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
      {!online && <OfflineBanner />}
      <h2 id="transaction-title" className="text-xl font-bold">
        {transaction ? 'Edit transaction' : 'Add transaction'}
      </h2>
      <form onSubmit={save} className="transaction-form mt-5">
        <fieldset disabled={saving} className="min-w-0 space-y-4">
          <label>
            Type
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value === 'income' ? 'income' : 'expense')
                setCategoryId('')
                setError('')
              }}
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
            <select
              name="category"
              required
              disabled={!matching.length}
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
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
              {loadError}{' '}
              <button
                type="button"
                disabled={!online}
                className="cursor-pointer underline"
                onClick={() => setRetry(retry + 1)}
              >
                Retry
              </button>
            </p>
          )}
          {online && !categories && !loadError && <p role="status">Loading categories...</p>}
          {categories && !matching.length && <p role="status">Add an {type} category in Settings first.</p>}
          <label>
            Description (optional)
            <input name="description" defaultValue={transaction?.description ?? ''} />
          </label>
          <label>
            Transaction date (DD/MM/YYYY)
            <input
              name="date"
              required
              placeholder="DD/MM/YYYY"
              defaultValue={
                transaction
                  ? displayDate(transaction.transaction_date)
                  : new Date().toLocaleDateString('en-GB')
              }
            />
          </label>
          <label>
            Payment method (optional)
            <select name="paymentMethod" defaultValue={transaction?.payment_method ?? ''}>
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
              disabled={!online || saving || !matching.length}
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
