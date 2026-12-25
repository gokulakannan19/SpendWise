import { monthKey, moveMonth, summarizeDashboard, type DashboardRow } from '../dashboardData'
import { supabase } from './supabase'

export async function getDashboardData(userId: string, month: Date, signal: AbortSignal, expensesOnly = false) {
  const start = `${monthKey(expensesOnly ? month : moveMonth(month, -5))}-01`
  const end = `${monthKey(moveMonth(month, 1))}-01`
  const rows: DashboardRow[] = []
  const pageSize = 500
  let total: number | undefined

  // Advance by the number actually returned, even if the project caps responses below 500.
  while (true) {
    const query = supabase
      .from('transactions')
      .select(
        'id, category_id, type, amount, description, transaction_date, category:categories(name, icon, color)',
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
  return summarizeDashboard(month, rows)
}
