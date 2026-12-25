import type { Category, Transaction } from './types/database'

type DashboardCategory = Pick<Category, 'name' | 'icon' | 'color'>

export interface DashboardRow extends Pick<
  Transaction,
  'id' | 'category_id' | 'type' | 'amount' | 'description' | 'transaction_date'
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

export function budgetProgress(amount: number, spent: bigint) {
  const limit = toPaise(amount)
  const remaining = limit - spent
  const status = spent >= limit ? 'red' : spent * 100n >= limit * 80n ? 'amber' : 'green'
  const percent = Number((spent * 10000n) / limit) / 100
  return { limit, remaining, percent, status } as const
}

// Rows arrive newest first. Keep dates as calendar strings, not UTC timestamps.
export function summarizeDashboard(month: Date, rows: DashboardRow[]) {
  const trends = Array.from({ length: 6 }, (_, index) => {
    const date = moveMonth(month, index - 5)
    return {
      key: monthKey(date),
      label: date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
      income: 0n,
      expense: 0n,
    }
  })
  const selected = trends[5]!
  const categories = new Map<string, DashboardCategory & { amount: bigint }>()
  const recent: (DashboardRow & { paise: bigint })[] = []

  for (const row of rows) {
    const period = trends.find((item) => item.key === row.transaction_date.slice(0, 7))
    if (!period) continue
    // NUMERIC(12,2) fits safely in integer paise per row. Sum as integers even for large histories.
    const paise = toPaise(row.amount)
    period[row.type] += paise
    if (period !== selected) continue

    if (recent.length < 5) recent.push({ ...row, paise })
    if (row.type === 'expense') {
      const category = categories.get(row.category_id) ?? { ...row.category, amount: 0n }
      category.amount += paise
      categories.set(row.category_id, category)
    }
  }

  const breakdown = Array.from(categories, ([id, category]) => ({
    id,
    ...category,
    percentage: (Number(category.amount) / Number(selected.expense)) * 100,
  })).sort((a, b) => b.percentage - a.percentage)

  return {
    income: selected.income,
    spent: selected.expense,
    balance: selected.income - selected.expense,
    breakdown,
    recent,
    trends,
  }
}

export type DashboardData = ReturnType<typeof summarizeDashboard>
