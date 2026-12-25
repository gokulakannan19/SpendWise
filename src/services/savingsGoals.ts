import type { SavingsContribution, SavingsGoal } from '../types/database'
import { supabase } from './supabase'
import { currentUserId, parseAmount, parseDate } from './transactions'

interface GoalInput {
  name: string
  targetAmount: string
  targetDate: string
}

interface ContributionInput {
  id: string
  amount: string
  withdrawal: boolean
  note: string
  date: string
}

function savingsError(code: string) {
  if (code === '23503' || code === 'PGRST116')
    return new Error('Goal no longer available. Refresh and retry.')
  if (code === '23514') return new Error('Withdrawal exceeds the available savings.')
  if (code === '22003') return new Error('Savings cannot exceed INR 9,999,999,999.99 per goal.')
  if (code === '23505') return new Error('Already recorded. Close the form and check the history.')
  if (code === '42501') return new Error('You do not have permission to access these savings.')
  return new Error('Savings request failed. Check your connection and retry.')
}

function goalValues(input: GoalInput) {
  const name = input.name.trim()
  if (!name) throw new Error('Enter a goal name.')
  return {
    name,
    target_amount: parseAmount(input.targetAmount),
    target_date: input.targetDate.trim() ? parseDate(input.targetDate) : null,
  }
}

export async function getSavingsGoals() {
  const userId = await currentUserId()
  const goals: SavingsGoal[] = []
  let total: number | undefined
  // Do not silently undercount dashboard savings when Supabase caps the response.
  while (true) {
    const { data, count, error } = await supabase
      .from('savings_goals')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(goals.length, goals.length + 499)
      .returns<SavingsGoal[]>()
    if (error) throw savingsError(error.code)
    if (count === null || (total !== undefined && count !== total)) {
      throw new Error('Could not load all goals. Retry.')
    }
    total = count
    goals.push(...data)
    if (goals.length === count) break
    if (!data.length || goals.length > count) throw new Error('Could not load all goals. Retry.')
  }
  if (new Set(goals.map((goal) => goal.id)).size !== goals.length) {
    throw new Error('Savings goals changed while loading. Please retry.')
  }
  return goals
}

export async function createSavingsGoal(input: GoalInput) {
  const values = goalValues(input)
  const userId = await currentUserId()
  const { error } = await supabase.from('savings_goals').insert({ ...values, user_id: userId })
  if (error) throw savingsError(error.code)
}

export async function updateSavingsGoal(id: string, input: GoalInput) {
  const values = goalValues(input)
  const userId = await currentUserId()
  const { error } = await supabase
    .from('savings_goals')
    .update(values)
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw savingsError(error.code)
}

export async function deleteSavingsGoal(id: string) {
  const userId = await currentUserId()
  const { error } = await supabase
    .from('savings_goals')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw savingsError(error.code)
}

export async function addContribution(goal: SavingsGoal, input: ContributionInput) {
  const amount = parseAmount(input.amount)
  if (input.withdrawal && amount > goal.current_amount) {
    throw new Error('Withdrawal exceeds the available savings.')
  }
  const date = parseDate(input.date)
  const userId = await currentUserId()
  if (goal.user_id !== userId) throw new Error('This goal is not available for your account.')
  const { error } = await supabase.from('savings_contributions').insert({
    id: input.id,
    goal_id: goal.id,
    user_id: userId,
    amount: input.withdrawal ? -amount : amount,
    note: input.note.trim() || null,
    contribution_date: date,
  })
  if (error) throw savingsError(error.code)
}

export async function getContributions(goalId: string, offset = 0) {
  const userId = await currentUserId()
  const { data, count, error } = await supabase
    .from('savings_contributions')
    .select('*', { count: 'exact' })
    .eq('user_id', userId)
    .eq('goal_id', goalId)
    .order('contribution_date', { ascending: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + 19)
    .returns<SavingsContribution[]>()
  if (error) throw savingsError(error.code)
  if (count === null) throw new Error('Could not load contribution history.')
  return { rows: data, hasMore: offset + data.length < count }
}
