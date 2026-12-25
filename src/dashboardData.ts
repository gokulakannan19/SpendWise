import type { Category, SavingsGoal, Transaction } from './types/database'

type DashboardCategory = Pick<Category, 'name' | 'icon' | 'color'>

export interface DashboardRow extends Pick<
  Transaction,
  'id' | 'category_id' | 'type' | 'amount' | 'description' | 'transaction_date' | 'payment_method'
> {
  category: DashboardCategory
}

export function moveMonth(month: Date, offset: number) {
  return new Date(month.getFullYear(), month.getMonth() + offset, 1)
}

export function monthKey(month: Date) {
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatINR(paise: bigint) {
  const absolute = paise < 0n ? -paise : paise
  const fraction = String(absolute % 100n).padStart(2, '0')
  return `${paise < 0n ? '-' : ''}${rupees.format(absolute / 100n)}.${fraction}`
}

export function toPaise(amount: number) {
  return BigInt(Math.round(amount * 100))
}

export function goalProgress(goal: SavingsGoal) {
  const target = toPaise(goal.target_amount)
  const current = toPaise(goal.current_amount)
  const completed = current >= target
  const remaining = completed ? 0n : target - current
  const percent = Number((current * 10000n) / target) / 100
  return { current, target, remaining, percent, completed }
}

export function summarizeSavings(goals: SavingsGoal[]) {
  let total = 0n
  let completed = 0
  for (const goal of goals) {
    total += toPaise(goal.current_amount)
    if (goal.current_amount >= goal.target_amount) completed++
  }
  return { total, active: goals.length - completed, completed }
}

export function budgetProgress(amount: number, spent: bigint) {
  const limit = toPaise(amount)
  const remaining = limit - spent
  const status = spent >= limit ? 'red' : spent * 100n >= limit * 80n ? 'amber' : 'green'
  const percent = Number((spent * 10000n) / limit) / 100
  return { limit, remaining, percent, status } as const
}

export function summarizePeriod(rows: DashboardRow[]) {
  let income = 0n
  let spent = 0n
  const categories = new Map<string, DashboardCategory & { amount: bigint }>()

  for (const row of rows) {
    const paise = toPaise(row.amount)
    if (row.type === 'income') {
      income += paise
    } else {
      spent += paise
      const category = categories.get(row.category_id) ?? { ...row.category, amount: 0n }
      category.amount += paise
      categories.set(row.category_id, category)
    }
  }

  const breakdown = Array.from(categories, ([id, category]) => ({
    id,
    ...category,
    percentage: spent ? (Number(category.amount) / Number(spent)) * 100 : 0,
  })).sort((a, b) => Number(b.amount - a.amount))

  return { income, spent, balance: income - spent, breakdown }
}

export function monthlyTotals(rows: DashboardRow[], start: Date, months: number) {
  const trends = Array.from({ length: months }, (_, index) => {
    const date = moveMonth(start, index)
    return {
      key: monthKey(date),
      label: date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
      income: 0n,
      expense: 0n,
    }
  })
  const byMonth = new Map(trends.map((item) => [item.key, item]))
  for (const row of rows) {
    const period = byMonth.get(row.transaction_date.slice(0, 7))
    if (period) period[row.type] += toPaise(row.amount)
  }
  return trends
}

// Rows arrive newest first. Keep dates as calendar strings, not UTC timestamps.
export function summarizeDashboard(month: Date, rows: DashboardRow[]) {
  const key = monthKey(month)
  const selected = rows.filter((row) => row.transaction_date.startsWith(key))
  return {
    ...summarizePeriod(selected),
    recent: selected.slice(0, 5).map((row) => ({ ...row, paise: toPaise(row.amount) })),
    trends: monthlyTotals(rows, moveMonth(month, -5), 6),
  }
}

export type DashboardData = ReturnType<typeof summarizeDashboard>
