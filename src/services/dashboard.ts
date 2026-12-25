import { monthKey, moveMonth, summarizeDashboard, type DashboardRow } from '../dashboardData'
import { supabase } from './supabase'
import { calendarRange, compareExpenses, nextDay, summarizeReport, type DateRange } from '../analyticsData'

export async function getAnalytics(userId: string, range: DateRange, signal: AbortSignal) {
  const today = new Date()
  const comparison = calendarRange(today, 2)
  const rows = await getReportRows(userId, range.from, nextDay(range.to), signal)
  // The comparison always uses the current and previous calendar months, not the export range.
  const comparisonRows =
    range.from <= comparison.from && range.to >= comparison.to
      ? rows
      : await getReportRows(userId, comparison.from, nextDay(comparison.to), signal, true)
  return { rows, ...summarizeReport(rows, range), comparison: compareExpenses(comparisonRows, today) }
}

export async function getDashboardData(
  userId: string,
  month: Date,
  signal: AbortSignal,
  expensesOnly = false,
) {
  const start = `${monthKey(expensesOnly ? month : moveMonth(month, -5))}-01`
  const end = `${monthKey(moveMonth(month, 1))}-01`
  const rows = await getReportRows(userId, start, end, signal, expensesOnly)
  return summarizeDashboard(month, rows)
}

// The first day is included; the end is the first day outside the report.
export async function getReportRows(
  userId: string,
  start: string,
  end: string,
  signal: AbortSignal,
  expensesOnly = false,
) {
  const rows: DashboardRow[] = []
  const pageSize = 500
  let total: number | undefined

  // Advance by the number actually returned, even if the project caps responses below 500.
  while (true) {
    const query = supabase
      .from('transactions')
      .select(
        'id, category_id, type, amount, description, transaction_date, payment_method, category:categories(name, icon, color)',
        { count: 'exact' },
      )
      .eq('user_id', userId)
      .gte('transaction_date', start)
      .lt('transaction_date', end)
    if (expensesOnly) query.eq('type', 'expense')

    const { data, count, error } = await query
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(rows.length, rows.length + pageSize - 1)
      .abortSignal(signal)
      .returns<DashboardRow[]>()

    if (error || count === null)
      throw new Error('Could not load transaction data. Check your connection and retry.')
    if (total !== undefined && total !== count)
      throw new Error('Transactions changed while loading. Please retry.')
    total = count
    rows.push(...data)
    if (rows.length === count) break
    if (!data.length || rows.length > count)
      throw new Error('Could not load the full transaction history. Please retry.')
  }
  // Editing a date between pages can shift a row without changing the count.
  if (new Set(rows.map((row) => row.id)).size !== rows.length) {
    throw new Error('Transactions changed while loading. Please retry.')
  }
  return rows
}
