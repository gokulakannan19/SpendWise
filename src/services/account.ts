import { supabase } from './supabase'

const tables = [
  'categories',
  'transactions',
  'budgets',
  'recurring_transactions',
  'savings_goals',
  'savings_contributions',
] as const

interface ExportRow {
  id: string
  user_id: string
}

export async function exportMyData(userId: string, signal: AbortSignal) {
  const records: Record<string, ExportRow[]> = {}
  for (const table of tables) {
    const rows: ExportRow[] = []
    const ids = new Set<string>()
    let total: number | undefined
    do {
      const { data, count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('id')
        .range(rows.length, rows.length + 499)
        .abortSignal(signal)
        .returns<ExportRow[]>()

      if (error || count === null || !data) {
        throw new Error('Could not export your data. Check your connection and try again.')
      }
      if ((total !== undefined && count !== total) || (!data.length && rows.length < count)) {
        throw new Error('The export is incomplete. Stop editing and try again.')
      }
      total = count
      for (const row of data) {
        if (row.user_id !== userId || !row.id || ids.has(row.id) || rows.length >= total) {
          throw new Error('Could not verify the export. No file was created.')
        }
        ids.add(row.id)
        rows.push(row)
      }
    } while (rows.length < total)
    records[table] = rows
  }
  return { exported_at: new Date().toISOString(), ...records }
}

export async function deleteMyAccount(confirmation: string) {
  if (confirmation !== 'DELETE') throw new Error('Type DELETE to confirm.')
  const { data, error } = await supabase.rpc('delete_my_account', { confirmation })
  if (error?.code === 'PT401') {
    throw new Error('Log out, log in with your password and confirm deletion again within five minutes.')
  }
  if (error || data !== true) {
    throw new Error('Could not confirm deletion. Check your connection and account status before retrying.')
  }
  const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
  if (signOutError) throw new Error('Account deleted. Could not finish signing out. Please log out.')
}
