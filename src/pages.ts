import { ArrowLeftRight, ChartColumn, ChartPie, Settings, Target } from 'lucide-react'

export const sections = [
  {
    path: '/transactions',
    title: 'Transactions',
    description: 'Review your income and expenses.',
    icon: ArrowLeftRight,
    color: 'bg-violet-100 text-violet-700',
  },
  {
    path: '/budgets',
    title: 'Budgets',
    description: 'Plan your spending by category.',
    icon: ChartPie,
    color: 'bg-teal-100 text-teal-700',
  },
  {
    path: '/analytics',
    title: 'Analytics',
    description: 'Explore your spending trends.',
    icon: ChartColumn,
    color: 'bg-blue-100 text-blue-700',
  },
  {
    path: '/goals',
    title: 'Goals',
    description: 'Track progress toward your savings goals.',
    icon: Target,
    color: 'bg-orange-100 text-orange-700',
  },
]

export const settings = {
  path: '/settings',
  title: 'Settings',
  description: 'Manage your preferences.',
  icon: Settings,
  color: 'bg-slate-100 text-slate-700',
}
