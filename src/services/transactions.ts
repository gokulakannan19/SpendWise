import type { Category, Transaction, TransactionType } from '../types/database'
import { supabase } from './supabase'

export const paymentMethods = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Bank Transfer', 'Other']
export const pageSize = 20

export interface TransactionFilters {
  search: string
  type: string
  category: string
  from: string
  to: string
  paymentMethod: string
  sort: string
}

export function displayDate(date: string) {
  return date.split('-').reverse().join('/')
}

export async function getTransactions(userId: string, filters: TransactionFilters, page: number) {
  let query = supabase.from('transactions').select('*', { count: 'exact' }).eq('user_id', userId)
  const search = filters.search.trim().replace(/[\\%_]/g, '\\$&')
  if (search) query = query.ilike('description', `%${search}%`)
  if (filters.type) query = query.eq('type', filters.type)
  if (filters.category) query = query.eq('category_id', filters.category)
  if (filters.from) query = query.gte('transaction_date', filters.from)
  if (filters.to) query = query.lte('transaction_date', filters.to)
  if (filters.paymentMethod) query = query.eq('payment_method', filters.paymentMethod)

  if (filters.sort === 'highest' || filters.sort === 'lowest') {
    query = query.order('amount', { ascending: filters.sort === 'lowest' })
  }
  const ascending = filters.sort === 'oldest'
  const start = (page - 1) * pageSize
  const { data, count, error } = await query
    .order('transaction_date', { ascending })
    .order('created_at', { ascending })
    .order('id', { ascending })
    .range(start, start + pageSize - 1)
    .returns<Transaction[]>()

  if (error) throw transactionError(error.code)
  if (count === null) throw new Error('Could not determine the number of transactions.')
  return { rows: data, count }
}

interface TransactionInput {
  type: TransactionType
  amount: string
  category: Category | undefined
  description: string
  date: string
  paymentMethod: string
}

export function parseAmount(value: string) {
  const text = value.trim()
  if (!text) throw new Error('Enter an amount.')
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(text)) {
    throw new Error('Enter a positive amount with at most two decimal places.')
  }
  const amount = Number(text)
  if (amount <= 0) throw new Error('Amount must be greater than zero.')
  if (amount > 9999999999.99) throw new Error('Amount cannot exceed 9,999,999,999.99.')
  return amount
}

export function parseDate(value: string) {
  const [day, month, year] = value.trim().split('/')
  const iso = `${year}-${month}-${day}`
  // Round-trip to reject dates JavaScript would roll into the next month.
  const date = new Date(iso)
  if (
    !/^\d{2}\/\d{2}\/\d{4}$/.test(value.trim()) ||
    year === '0000' ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== iso
  ) {
    throw new Error('Enter a valid date in DD/MM/YYYY format.')
  }
  return iso
}

export async function currentUserId() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) throw new Error('Could not verify your account. Check your connection and retry.')
  return user.id
}

export function transactionError(code: string) {
  if (code === '23503') return new Error('This category is no longer available. Choose another category.')
  if (code === '42501') return new Error('You do not have permission to access this transaction.')
  if (code === 'PGRST116')
    return new Error('Transaction not found or no longer accessible. Refresh and retry.')
  return new Error('Transaction request failed. Check your connection and try again.')
}

async function transactionValues(input: TransactionInput) {
  const amount = parseAmount(input.amount)
  const category = input.category
  if (!category || category.type !== input.type) {
    throw new Error(`Select an ${input.type} category.`)
  }
  const transactionDate = parseDate(input.date)

  const userId = await currentUserId()
  if (category.user_id !== userId) throw new Error('This category is not available for your account.')

  return {
    user_id: userId,
    category_id: category.id,
    type: input.type,
    amount,
    description: input.description.trim() || null,
    transaction_date: transactionDate,
    payment_method: input.paymentMethod || null,
  }
}

export async function createTransaction(input: TransactionInput, id: string) {
  const values = await transactionValues(input)
  const { error } = await supabase.from('transactions').insert({ ...values, id })
  if (error?.code === '23505') throw new Error('This transaction was already saved. Check your history.')
  if (error) throw transactionError(error.code)
}

export async function updateTransaction(id: string, input: TransactionInput) {
  const { user_id, ...values } = await transactionValues(input)
  const { data, error } = await supabase
    .from('transactions')
    .update(values)
    .eq('user_id', user_id)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw transactionError(error.code)
  if (data?.id !== id) throw new Error('Could not confirm the transaction update.')
}

export async function deleteTransaction(id: string) {
  const userId = await currentUserId()
  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw transactionError(error.code)
  if (data?.id !== id) throw new Error('Could not confirm the transaction deletion.')
}
