import { validateSchedule } from '../recurrence'
import type { Category, RecurringTransaction, TransactionType } from '../types/database'
import { supabase } from './supabase'
import { currentUserId, parseAmount, transactionError } from './transactions'

interface RecurringInput {
  type: TransactionType
  amount: string
  category: Category | undefined
  description: string
  frequency: string
  startDate: string
  endDate: string
  nextRunDate: string
  isActive: boolean
}

async function recurringValues(input: RecurringInput) {
  const amount = parseAmount(input.amount)
  const category = input.category
  if (!category || category.type !== input.type) throw new Error(`Select an ${input.type} category.`)
  const schedule = validateSchedule(input.startDate, input.endDate, input.nextRunDate, input.frequency)
  const userId = await currentUserId()
  if (category.user_id !== userId) throw new Error('This category is not available for your account.')
  return {
    user_id: userId,
    category_id: category.id,
    type: input.type,
    amount,
    description: input.description.trim() || null,
    ...schedule,
    is_active: input.isActive,
  }
}

export async function getRecurringTransactions() {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('recurring_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('next_run_date')
    .order('id')
    .returns<RecurringTransaction[]>()
  if (error) throw transactionError(error.code)
  return data
}

export async function createRecurringTransaction(input: RecurringInput) {
  const values = await recurringValues(input)
  const { error } = await supabase.from('recurring_transactions').insert(values)
  if (error) throw transactionError(error.code)
}

export async function recordRecurringTransaction(item: RecurringTransaction) {
  const { data, error } = await supabase.rpc('record_recurring_transaction', {
    p_id: item.id,
    p_scheduled_date: item.next_run_date,
    p_details: {
      type: item.type,
      amount: item.amount,
      description: item.description,
      category_id: item.category_id,
      frequency: item.frequency,
      start_date: item.start_date,
      end_date: item.end_date,
    },
  })
  if (error?.code === 'P0002') {
    throw new Error('This schedule changed, was already recorded or is unavailable. Refresh and check history.')
  }
  if (error?.code === '22008') throw new Error('The scheduled date is after the end date.')
  if (error) throw transactionError(error.code)
  if (!data) throw new Error('Could not confirm recording. Check transaction history before retrying.')
}

async function updateDefinition(id: string, userId: string, values: Partial<RecurringTransaction>) {
  const { data, error } = await supabase
    .from('recurring_transactions')
    .update(values)
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error?.code === '23514') throw new Error('Choose a next run date after the last recorded date.')
  if (error) throw transactionError(error.code)
  if (data?.id !== id) throw new Error('Could not confirm the recurring transaction update.')
}

export async function updateRecurringTransaction(id: string, input: RecurringInput) {
  const { user_id, ...values } = await recurringValues(input)
  await updateDefinition(id, user_id, values)
}

export async function toggleRecurringTransaction(id: string, isActive: boolean) {
  await updateDefinition(id, await currentUserId(), { is_active: isActive })
}

export async function deleteRecurringTransaction(id: string) {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('recurring_transactions')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw transactionError(error.code)
  if (data?.id !== id) throw new Error('Could not confirm the recurring transaction deletion.')
}
