import type { Category } from '../types/database'

export type CategoryInput = Pick<Category, 'name' | 'type' | 'icon' | 'color'>

export const defaultCategories: CategoryInput[] = [
  { name: 'Food', type: 'expense', icon: 'Utensils', color: '#ea580c' },
  { name: 'Groceries', type: 'expense', icon: 'Cart', color: '#16a34a' },
  { name: 'Transportation', type: 'expense', icon: 'Bus', color: '#2563eb' },
  { name: 'Rent', type: 'expense', icon: 'House', color: '#7c3aed' },
  { name: 'Utilities', type: 'expense', icon: 'Lightbulb', color: '#ca8a04' },
  { name: 'Shopping', type: 'expense', icon: 'Bag', color: '#db2777' },
  { name: 'Healthcare', type: 'expense', icon: 'Heart', color: '#dc2626' },
  { name: 'Entertainment', type: 'expense', icon: 'Film', color: '#9333ea' },
  { name: 'Other', type: 'expense', icon: 'Tag', color: '#64748b' },
  { name: 'Salary', type: 'income', icon: 'Wallet', color: '#059669' },
  { name: 'Freelance', type: 'income', icon: 'Briefcase', color: '#0891b2' },
  { name: 'Investments', type: 'income', icon: 'Chart', color: '#4f46e5' },
  { name: 'Other Income', type: 'income', icon: 'Coins', color: '#0d9488' },
]
