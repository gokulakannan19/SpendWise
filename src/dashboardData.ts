export const monthlyBudget = 25000
export const categories = ['Bills', 'Food', 'Shopping', 'Travel', 'Other'] as const
type ExpenseCategory = typeof categories[number]

interface Transaction {
  description: string
  category: ExpenseCategory | 'Salary' | 'Freelance' | 'Savings'
  type: 'income' | 'expense' | 'saving'
  amount: number
  date: Date
}

export const today = new Date()

function daysAgo(days: number) {
  // Keep the sample activity in this month, even on the first day.
  const day = Math.max(1, today.getDate() - days)
  return new Date(today.getFullYear(), today.getMonth(), day)
}

const transactions: Transaction[] = [
  { description: 'Grocery run', category: 'Food', type: 'expense', amount: 1200, date: daysAgo(0) },
  { description: 'Design project', category: 'Freelance', type: 'income', amount: 5000, date: daysAgo(1) },
  { description: 'Metro recharge', category: 'Travel', type: 'expense', amount: 1800, date: daysAgo(2) },
  { description: 'Online order', category: 'Shopping', type: 'expense', amount: 3000, date: daysAgo(3) },
  { description: 'Electricity bill', category: 'Bills', type: 'expense', amount: 1500, date: daysAgo(4) },
  { description: 'Dining out', category: 'Food', type: 'expense', amount: 3000, date: daysAgo(5) },
  { description: 'Gifts', category: 'Other', type: 'expense', amount: 1000, date: daysAgo(6) },
  { description: 'Rent', category: 'Bills', type: 'expense', amount: 7000, date: daysAgo(7) },
  { description: 'Emergency fund', category: 'Savings', type: 'saving', amount: 10000, date: daysAgo(8) },
  { description: 'Monthly salary', category: 'Salary', type: 'income', amount: 45000, date: daysAgo(9) },
]

function total(items: Transaction[]) {
  return items.reduce((sum, item) => sum + item.amount, 0)
}

const expenses = transactions.filter(item => item.type === 'expense')
export const spent = total(expenses)
export const income = total(transactions.filter(item => item.type === 'income'))
// Savings are earmarked funds, not an additional expense.
export const savings = total(transactions.filter(item => item.type === 'saving'))
export const balance = income - spent
export const remaining = monthlyBudget - spent
export const utilization = Math.round(spent / monthlyBudget * 100)

export const breakdown = categories.map(category => {
  const amount = total(expenses.filter(item => item.category === category))
  return { category, amount, percentage: spent ? amount / spent * 100 : 0 }
})

export const recentTransactions = transactions
  .filter(item => item.type !== 'saving')
  .sort((a, b) => b.date.getTime() - a.date.getTime())
  .slice(0, 5)

export const formatINR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
}).format
