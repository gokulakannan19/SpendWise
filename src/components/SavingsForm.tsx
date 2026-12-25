import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import OfflineBanner from './OfflineBanner'
import { formatINR, toPaise } from '../dashboardData'
import { addContribution, createSavingsGoal, updateSavingsGoal } from '../services/savingsGoals'
import { displayDate } from '../services/transactions'
import type { SavingsGoal } from '../types/database'

export type SavingsAction =
  | { kind: 'Create goal'; goal?: undefined }
  | { kind: 'Edit goal' | 'Add money' | 'Withdraw'; goal: SavingsGoal }

interface Props {
  action: SavingsAction
  onClose: () => void
  onSaved: (message: string) => void
}

export default function SavingsForm({ action, onClose, onSaved }: Props) {
  const { kind, goal } = action
  const contribution = kind === 'Add money' || kind === 'Withdraw'
  const dialog = useRef<HTMLDialogElement>(null)
  const online = useOnlineStatus()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // Reuse the same primary key if a submitted contribution needs a network retry.
  const [contributionId] = useState(() => crypto.randomUUID())

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const amount = String(form.get('amount') ?? '')
    const date = String(form.get('date') ?? '')
    setSaving(true)
    setError('')
    try {
      if (contribution) {
        await addContribution(goal, {
          id: contributionId,
          amount,
          withdrawal: kind === 'Withdraw',
          note: String(form.get('note') ?? ''),
          date,
        })
        onSaved(kind === 'Withdraw' ? 'Withdrawal recorded.' : 'Deposit recorded.')
      } else {
        const input = { name: String(form.get('name') ?? ''), targetAmount: amount, targetDate: date }
        if (goal) await updateSavingsGoal(goal.id, input)
        else await createSavingsGoal(input)
        onSaved(goal ? 'Goal updated.' : 'Goal created.')
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save. Please retry.')
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="savings-title"
      onCancel={(event) => (saving ? event.preventDefault() : onClose())}
      className="panel m-auto max-h-[90dvh] w-full max-w-md overflow-y-auto p-5 text-inherit shadow-lg backdrop:bg-slate-950/50 sm:p-6"
    >
      {!online && <OfflineBanner />}
      <h2 id="savings-title" className="text-xl font-bold">
        {kind}
      </h2>
      <form onSubmit={save} className="transaction-form mt-5">
        <fieldset disabled={saving} className="min-w-0 space-y-4">
          {contribution ? (
            <p className="wrap-anywhere text-sm">
              {goal.name} · Saved: {formatINR(toPaise(goal.current_amount))}
            </p>
          ) : (
            <label>
              Goal name
              <input name="name" required defaultValue={goal?.name} />
            </label>
          )}
          <label>
            {contribution ? 'Amount (INR)' : 'Target amount (INR)'}
            <input
              name="amount"
              required
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={contribution ? '' : goal?.target_amount}
            />
          </label>
          <label>
            {contribution ? 'Contribution date' : 'Target date (optional)'}
            <input
              name="date"
              placeholder="DD/MM/YYYY"
              required={contribution}
              defaultValue={
                contribution
                  ? new Date().toLocaleDateString('en-GB')
                  : goal?.target_date
                    ? displayDate(goal.target_date)
                    : ''
              }
            />
          </label>
          {contribution && (
            <label>
              Note (optional)
              <input name="note" />
            </label>
          )}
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
              disabled={saving || !online}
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
