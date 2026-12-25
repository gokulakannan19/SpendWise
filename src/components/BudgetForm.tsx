import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import OfflineBanner from './OfflineBanner'
import { createBudget, updateBudget } from '../services/budgets'
import type { Budget, Category } from '../types/database'

interface BudgetFormProps {
  month: Date
  categories: Category[]
  budget?: Budget
  onClose: () => void
  onSaved: (month: Date) => void
}

export default function BudgetForm({ month, categories, budget, onClose, onSaved }: BudgetFormProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const online = useOnlineStatus()
  const [byCategory, setByCategory] = useState(Boolean(budget?.category_id))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const amount = String(form.get('amount') ?? '')
    setSaving(true)
    setError('')
    try {
      if (budget) {
        await updateBudget(budget.id, amount)
        onSaved(month)
      } else {
        const category = categories.find((item) => item.id === form.get('category'))
        if (byCategory && !category) throw new Error('Choose an expense category.')
        const number = Number(form.get('month'))
        const year = Number(form.get('year'))
        await createBudget({ amount, month: number, year, category: category ?? null })
        onSaved(new Date(year, number - 1, 1))
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save budget.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="budget-title"
      onCancel={(event) => (saving ? event.preventDefault() : onClose())}
      className="panel m-auto max-h-[90dvh] w-full max-w-md overflow-y-auto p-5 text-inherit shadow-lg backdrop:bg-slate-950/50"
    >
      {!online && <OfflineBanner />}
      <h2 id="budget-title" className="text-xl font-bold">
        {budget ? 'Edit budget' : 'Add budget'}
      </h2>
      <form className="transaction-form mt-5" onSubmit={save}>
        <fieldset disabled={saving} className="space-y-4">
          <label>
            Budget type
            <select
              disabled={!!budget}
              value={byCategory ? 'category' : 'overall'}
              onChange={(event) => setByCategory(event.target.value === 'category')}
            >
              <option value="overall">Overall</option>
              <option value="category">Category</option>
            </select>
          </label>
          {byCategory && (
            <label>
              Expense category
              <select name="category" required disabled={!!budget} defaultValue={budget?.category_id ?? ''}>
                <option value="">Select a category</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {!categories.length && <span>Add an expense category in Settings first.</span>}
            </label>
          )}
          <label>
            Amount (INR)
            <input
              name="amount"
              inputMode="decimal"
              required
              placeholder="0.00"
              defaultValue={budget?.amount}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Month
              <select name="month" defaultValue={month.getMonth() + 1} disabled={!!budget}>
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index} value={index + 1}>
                    {new Date(2000, index, 1).toLocaleDateString('en-IN', { month: 'long' })}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Year
              <input
                type="number"
                required
                name="year"
                min="1900"
                max="2100"
                defaultValue={month.getFullYear()}
                disabled={!!budget}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-5 font-medium">
            <button type="button" className="cursor-pointer" onClick={onClose}>
              Cancel
            </button>
            <button
              disabled={!online || saving || (byCategory && !categories.length)}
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
