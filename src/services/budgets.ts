import type { Budget, Category } from '../types/database'
import { supabase } from './supabase'
import { currentUserId, parseAmount } from './transactions'

function budgetError(code: string) {
  if (code === '23505')
    return new Error('This budget already exists for that month. Edit its amount instead.')
  if (code === '23503') return new Error('Choose an existing expense category from your account.')
  if (code === '23514') return new Error('Check the amount, month and year.')
  if (code === '42501' || code === 'PGRST116') return new Error('Budget not found or access denied.')
  return new Error('Could not complete the budget request. Check your connection and retry.')
}

export async function getBudgets(month: number, year: number, overallOnly = false): Promise<Budget[]> {
  const userId = await currentUserId()
  const query = supabase.from('budgets').select('*').eq('user_id', userId).eq('month', month).eq('year', year)
  if (overallOnly) query.is('category_id', null)
  const { data, error } = await query.order('created_at')
  if (error) throw budgetError(error.code)
  return data
}

interface BudgetInput {
  month: number
  year: number
  amount: string
  category: Category | null
}

export async function createBudget({ month, year, amount, category }: BudgetInput) {
  const value = parseAmount(amount)
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new Error('Choose a month from 1 to 12.')
  if (!Number.isInteger(year) || year < 1900 || year > 2100)
    throw new Error('Enter a year from 1900 to 2100.')
  const userId = await currentUserId()
  if (category && (category.type !== 'expense' || category.user_id !== userId)) {
    throw new Error('Choose an expense category from your account.')
  }
  const { error } = await supabase.from('budgets').insert({
    user_id: userId,
    category_id: category?.id ?? null,
    amount: value,
    month,
    year,
  })
  if (error) throw budgetError(error.code)
}

export async function updateBudget(id: string, amount: string) {
  const value = parseAmount(amount)
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('budgets')
    .update({ amount: value })
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw budgetError(error.code)
  if (data?.id !== id) throw new Error('Could not confirm the budget update.')
}

export async function deleteBudget(id: string) {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('budgets')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw budgetError(error.code)
  if (data?.id !== id) throw new Error('Could not confirm the budget deletion.')
}
