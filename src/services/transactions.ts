import type { Category, TransactionType } from '../types/database'
import { supabase } from './supabase'

interface TransactionInput {
  type: TransactionType
  amount: string
  category: Category | undefined
  description: string
  date: string
  paymentMethod: string
}

function parseAmount(value: string) {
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

function parseDate(value: string) {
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

export async function createTransaction(input: TransactionInput) {
  const amount = parseAmount(input.amount)
  const category = input.category
  if (!category || category.type !== input.type) {
    throw new Error(`Select an ${input.type} category.`)
  }
  const transactionDate = parseDate(input.date)

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) throw new Error('Could not verify your account. Please sign in again.')
  if (category.user_id !== user.id) throw new Error('This category is not available for your account.')

  const { error } = await supabase.from('transactions').insert({
    user_id: user.id,
    category_id: category.id,
    type: input.type,
    amount,
    description: input.description.trim() || null,
    transaction_date: transactionDate,
    payment_method: input.paymentMethod || null,
  })

  if (error?.code === '23503')
    throw new Error('This category is no longer available. Choose another category.')
  if (error?.code === '42501') throw new Error('You do not have permission to save this transaction.')
  if (error) throw new Error('Could not save the transaction. Check your connection and try again.')
}
