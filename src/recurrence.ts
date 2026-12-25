import type { RecurringTransaction } from './types/database'

type Frequency = RecurringTransaction['frequency']
export const frequencies: Frequency[] = ['daily', 'weekly', 'monthly', 'yearly']

function calendarDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000') ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error('Enter a valid calendar date.')
  }
  return date
}

export function validateSchedule(start: string, end: string, next: string, frequency: string) {
  const selected = frequencies.find((item) => item === frequency)
  if (!selected) throw new Error('Select a valid frequency.')
  if (!start || !next) throw new Error('Enter a start date and next run date.')
  calendarDate(start)
  calendarDate(next)
  if (end) calendarDate(end)
  if (end && end < start) throw new Error('End date cannot be before the start date.')
  if (next < start) throw new Error('Next run date cannot be before the start date.')
  return { start_date: start, end_date: end || null, next_run_date: next, frequency: selected }
}

export function nextRunDate(current: string, frequency: Frequency, anchor = current) {
  const date = calendarDate(current)
  if (frequency === 'daily' || frequency === 'weekly') {
    date.setUTCDate(date.getUTCDate() + (frequency === 'daily' ? 1 : 7))
  } else if (frequency === 'monthly' || frequency === 'yearly') {
    // Day zero of the following month is the last day of the target month.
    const targetMonth = date.getUTCMonth() + (frequency === 'monthly' ? 1 : 12)
    date.setUTCMonth(targetMonth + 1, 0)
    date.setUTCDate(Math.min(calendarDate(anchor).getUTCDate(), date.getUTCDate()))
  } else {
    throw new Error('Select a valid frequency.')
  }
  if (date.getUTCFullYear() > 9999) throw new Error('Next run date exceeds year 9999.')
  return date.toISOString().slice(0, 10)
}
