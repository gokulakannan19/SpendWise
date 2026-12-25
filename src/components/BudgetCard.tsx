import type { ReactNode } from 'react'
import { budgetProgress, formatINR } from '../dashboardData'
import type { Budget } from '../types/database'

const colors = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-rose-600',
}

interface BudgetCardProps {
  title: string
  budget?: Budget
  spent: bigint
  children?: ReactNode
}

export default function BudgetCard({ title, budget, spent, children }: BudgetCardProps) {
  const progress = budget && budgetProgress(budget.amount, spent)
  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="wrap-anywhere font-semibold">{title}</h2>
        {children}
      </div>
      {progress ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="wrap-anywhere text-xl">{formatINR(progress.limit)}</strong>
            <span className="text-sm font-medium">{progress.percent}% used</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${colors[progress.status]}`}
              style={{ width: `${Math.min(progress.percent, 100)}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-3 text-sm">
            <span>
              Spent <strong className="block">{formatINR(spent)}</strong>
            </span>
            <span>
              Remaining <strong className="block">{formatINR(progress.remaining)}</strong>
            </span>
          </div>
          {progress.status === 'amber' && (
            <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
              Approaching your budget limit.
            </p>
          )}
          {progress.status === 'red' && (
            <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
              {progress.remaining < 0n
                ? `Over budget by ${formatINR(-progress.remaining)}.`
                : 'Budget limit reached.'}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="text-slate-600 dark:text-slate-300">No budget set</p>
          <p className="text-sm">
            Total expenses: <strong>{formatINR(spent)}</strong>
          </p>
        </>
      )}
    </section>
  )
}
