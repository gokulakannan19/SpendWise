export type TransactionType = 'income' | 'expense'

interface UserRow {
  id: string
  user_id: string
  created_at: string
}

export interface Category extends UserRow {
  name: string
  type: TransactionType
  icon: string | null
  color: string | null
}

export interface Transaction extends UserRow {
  category_id: string
  type: TransactionType
  amount: number
  description: string | null
  transaction_date: string
  payment_method: string | null
  updated_at: string
}

export interface Budget extends UserRow {
  category_id: string | null
  readonly category_type: 'expense'
  amount: number
  month: number
  year: number
}

export interface RecurringTransaction extends UserRow {
  category_id: string
  type: TransactionType
  amount: number
  description: string | null
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
  start_date: string
  end_date: string | null
  next_run_date: string
  last_recorded_date: string | null
  is_active: boolean
}

export interface SavingsGoal extends UserRow {
  name: string
  target_amount: number
  current_amount: number
  target_date: string | null
}

export interface SavingsContribution extends UserRow {
  goal_id: string
  amount: number
  note: string | null
  contribution_date: string
}
