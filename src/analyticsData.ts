import {
  monthKey,
  monthlyTotals,
  moveMonth,
  summarizePeriod,
  toPaise,
  type DashboardRow,
} from './dashboardData'

export interface DateRange {
  from: string
  to: string
}

export function calendarRange(today: Date, months: number, offset = 0): DateRange {
  const last = moveMonth(today, offset)
  const lastDay = new Date(last.getFullYear(), last.getMonth() + 1, 0).getDate()
  return {
    from: `${monthKey(moveMonth(last, 1 - months))}-01`,
    to: `${monthKey(last)}-${lastDay}`,
  }
}

// Advance date-only strings in UTC so a daylight-saving change cannot skip a day.
export function nextDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().split('T')[0]!
}

function percentage(value: bigint, base: bigint) {
  return base === 0n ? null : (Number(value) / Number(base)) * 100
}

export function compareExpenses(rows: DashboardRow[], today: Date) {
  const [previous, current] = monthlyTotals(rows, moveMonth(today, -1), 2)
  const difference = current!.expense - previous!.expense
  return {
    previous: previous!,
    current: current!,
    difference,
    change: percentage(difference, previous!.expense),
  }
}

export function summarizeReport(rows: DashboardRow[], range: DateRange) {
  const summary = summarizePeriod(rows)
  const start = new Date(`${range.from}T00:00:00`)
  const end = new Date(`${range.to}T00:00:00`)
  const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1
  const monthly = monthlyTotals(rows, start, months).map((item) => ({
    label: item.label,
    income: Number(item.income) / 100,
    expense: Number(item.expense) / 100,
  }))

  const spending = new Map<string, bigint>()
  for (const row of rows) {
    if (row.type !== 'expense') continue
    const day = row.transaction_date
    spending.set(day, (spending.get(day) ?? 0n) + toPaise(row.amount))
  }
  const daily = []
  for (let day = range.from; day <= range.to; day = nextDay(day)) {
    daily.push({ day, expense: Number(spending.get(day) ?? 0n) / 100 })
    if (day === range.to) break
  }

  return { ...summary, monthly, daily, savingsRate: percentage(summary.balance, summary.income) }
}

function csvText(value: string | null) {
  const text = value ?? ''
  // Quoting alone does not stop spreadsheets from evaluating formulas.
  const safe = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function reportCsv(rows: DashboardRow[]) {
  const lines = ['Date,Type,Category,Description,Amount,Payment Method']
  for (const row of rows) {
    lines.push(
      [
        row.transaction_date,
        row.type,
        csvText(row.category.name),
        csvText(row.description),
        Number(row.amount).toFixed(2),
        csvText(row.payment_method),
      ].join(','),
    )
  }
  return '\uFEFF' + lines.join('\r\n')
}
