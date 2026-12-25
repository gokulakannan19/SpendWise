import { useEffect, useState } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import { Pencil, Trash2 } from 'lucide-react'
import SavingsForm, { type SavingsAction } from '../components/SavingsForm'
import { formatINR, goalProgress, toPaise } from '../dashboardData'
import { deleteSavingsGoal, getContributions, getSavingsGoals } from '../services/savingsGoals'
import { displayDate } from '../services/transactions'
import type { SavingsContribution, SavingsGoal } from '../types/database'

function ContributionHistory({ goalId }: { goalId: string }) {
  const online = useOnlineStatus()
  const [rows, setRows] = useState<SavingsContribution[]>([])
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getContributions(goalId, offset)
      .then((result) => {
        if (!active) return
        setRows((previous) => [...previous, ...result.rows])
        setHasMore(result.hasMore)
      })
      .catch((error) => {
        if (active) setError(error instanceof Error ? error.message : 'Could not load history.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [goalId, offset, retry])

  return (
    <div className="space-y-3 border-t border-slate-200 pt-4 text-sm dark:border-slate-700">
      <h3 className="font-semibold">Contribution history</h3>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap justify-between gap-2">
            <div className="min-w-0 wrap-anywhere">
              {displayDate(row.contribution_date)} · {row.amount > 0 ? 'Deposit' : 'Withdrawal'}
              {row.note && <p className="text-slate-600 dark:text-slate-400">{row.note}</p>}
            </div>
            <span
              className={
                row.amount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-300'
              }
            >
              {formatINR(toPaise(row.amount))}
            </span>
          </li>
        ))}
      </ul>
      {loading ? (
        online && <p role="status">Loading history...</p>
      ) : error ? (
        <p role="alert">
          {error}{' '}
          <button disabled={!online} className="cursor-pointer underline" onClick={() => setRetry(retry + 1)}>
            Retry
          </button>
        </p>
      ) : !rows.length ? (
        <p>No contributions yet.</p>
      ) : (
        hasMore && (
          <button
            disabled={!online}
            className="cursor-pointer underline"
            onClick={() => setOffset(rows.length)}
          >
            Load more
          </button>
        )
      )}
    </div>
  )
}

export default function Goals() {
  const online = useOnlineStatus()
  const [goals, setGoals] = useState<SavingsGoal[]>([])
  const [action, setAction] = useState<SavingsAction | null>(null)
  const [history, setHistory] = useState('')
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!online) return
    let active = true
    setLoading(true)
    setError('')
    getSavingsGoals()
      .then((items) => {
        if (active) setGoals(items)
      })
      .catch((error) => {
        if (active) setError(error instanceof Error ? error.message : 'Could not load savings goals.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refresh, online])

  function reload(feedback: string) {
    setAction(null)
    setMessage(feedback)
    setRefresh((value) => value + 1)
  }

  async function remove(goal: SavingsGoal) {
    if (!window.confirm(`Delete "${goal.name}" and its entire contribution history? This cannot be undone.`))
      return
    setDeleting(true)
    setMessage('')
    try {
      await deleteSavingsGoal(goal.id)
      reload('Goal deleted.')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not delete goal.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Savings goals</h1>
        <button
          className="cursor-pointer rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
          disabled={!online || loading || deleting || !!error}
          onClick={() => setAction({ kind: 'Create goal' })}
        >
          Create goal
        </button>
      </header>
      {message && (
        <p role="status" className="text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
      {loading ? (
        online && <p role="status">Loading goals...</p>
      ) : error ? (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}{' '}
          <button disabled={!online} className="cursor-pointer underline" onClick={() => reload('')}>
            Retry
          </button>
        </p>
      ) : !goals.length ? (
        <p role="status" className="panel p-8 text-center">
          Create your first goal to track deposits and withdrawals.
        </p>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          {goals.map((goal) => {
            const { current, target, remaining, percent, completed } = goalProgress(goal)
            return (
              <section key={goal.id} className="panel min-w-0 space-y-4 wrap-anywhere p-5">
                <header className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">{goal.name}</h2>
                  <div className="flex">
                    <button
                      className="cursor-pointer p-3"
                      disabled={!online || deleting}
                      aria-label={`Edit ${goal.name}`}
                      onClick={() => setAction({ kind: 'Edit goal', goal })}
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      className="cursor-pointer p-3 text-rose-600 dark:text-rose-400"
                      disabled={!online || deleting}
                      aria-label={`Delete ${goal.name}`}
                      onClick={() => remove(goal)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </header>
                <p className="text-sm">
                  Saved <strong className="text-xl">{formatINR(current)}</strong> of {formatINR(target)}
                </p>
                <div>
                  <div className="flex justify-between gap-2 text-sm font-medium">
                    <span
                      className={
                        completed
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-violet-700 dark:text-violet-300'
                      }
                    >
                      {completed ? 'Completed' : 'In Progress'}
                    </span>
                    <span>{percent}%</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${completed ? 'bg-emerald-500' : 'bg-violet-500'}`}
                      style={{ width: `${Math.min(percent, 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <span>Remaining: {formatINR(remaining)}</span>
                  <span>
                    {goal.target_date ? `Target date: ${displayDate(goal.target_date)}` : 'No target date'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
                  <button
                    disabled={!online || deleting}
                    className="cursor-pointer rounded-xl bg-violet-600 px-4 py-3 text-white hover:bg-violet-700"
                    onClick={() => setAction({ kind: 'Add money', goal })}
                  >
                    Add money
                  </button>
                  <button
                    disabled={!online || deleting || current === 0n}
                    className="cursor-pointer py-3 disabled:opacity-50"
                    onClick={() => setAction({ kind: 'Withdraw', goal })}
                  >
                    Withdraw
                  </button>
                  <button
                    className="cursor-pointer py-3 text-violet-700 dark:text-violet-300"
                    aria-expanded={history === goal.id}
                    disabled={!online}
                    onClick={() => setHistory(history === goal.id ? '' : goal.id)}
                  >
                    {history === goal.id ? 'Hide history' : 'History'}
                  </button>
                </div>
                {history === goal.id && <ContributionHistory goalId={goal.id} />}
              </section>
            )
          })}
        </div>
      )}
      {action && <SavingsForm action={action} onClose={() => setAction(null)} onSaved={reload} />}
    </div>
  )
}
