import assert from 'node:assert/strict'
import test from 'node:test'
import {
  budgetProgress,
  formatINR,
  goalProgress,
  monthKey,
  moveMonth,
  summarizeDashboard,
  summarizeSavings,
} from '../src/dashboardData.ts'

const february = new Date(2024, 1, 29)

test('goal progress keeps paise, clamps remaining and allows overfunding', () => {
  assert.deepEqual(goalProgress({ target_amount: 10, current_amount: 3.33 }), {
    current: 333n,
    target: 1000n,
    remaining: 667n,
    percent: 33.3,
    completed: false,
  })
  assert.deepEqual(goalProgress({ target_amount: 10, current_amount: 12.5 }), {
    current: 1250n,
    target: 1000n,
    remaining: 0n,
    percent: 125,
    completed: true,
  })
  assert.equal(goalProgress({ target_amount: 10, current_amount: 10 }).completed, true)
})

test('dashboard totals include actual balances of active and completed goals', () => {
  assert.deepEqual(summarizeSavings([]), { total: 0n, active: 0, completed: 0 })
  const goals = [
    { target_amount: 200, current_amount: 0.1 },
    { target_amount: 50, current_amount: 50 },
    { target_amount: 100, current_amount: 120.2 },
  ]
  assert.deepEqual(summarizeSavings(goals), { total: 17030n, active: 1, completed: 2 })
})

test('budget status switches at exactly 80% and 100% and reports overspending', () => {
  assert.equal(budgetProgress(100, 7999n).status, 'green')
  assert.equal(budgetProgress(100, 8000n).status, 'amber')
  assert.equal(budgetProgress(100, 9999n).status, 'amber')
  assert.equal(budgetProgress(100, 10000n).status, 'red')
  assert.deepEqual(budgetProgress(10.25, 1230n), {
    limit: 1025n,
    remaining: -205n,
    percent: 120,
    status: 'red',
  })
})

test('overall and category spending exclude income and other months without double counting', () => {
  const data = summarizeDashboard(february, [
    row('1', '2024-02-29', 'income', 500, 'Salary'),
    row('2', '2024-02-29', 'expense', 10, 'Travel'),
    row('3', '2024-02-01', 'expense', 30, 'Food'),
    row('4', '2024-01-31', 'expense', 5, 'Travel'),
  ])
  assert.equal(budgetProgress(50, data.spent).percent, 80)
  const travel = data.breakdown.find((item) => item.id === 'Travel')
  assert.equal(budgetProgress(20, travel.amount).remaining, 1000n)
})

function row(id, date, type, amount, name) {
  return {
    id,
    transaction_date: date,
    type,
    amount,
    description: null,
    category_id: name,
    category: { name, icon: null, color: null },
  }
}

test('uses calendar dates across leap day and year boundaries', () => {
  assert.equal(monthKey(moveMonth(february, 1)), '2024-03')
  const data = summarizeDashboard(february, [
    row('a', '2024-03-01', 'income', 90, 'Salary'),
    row('b', '2024-02-29', 'income', 0.3, 'Salary'),
    row('c', '2024-02-01', 'expense', 0.2, 'Food'),
    row('d', '2024-02-01', 'expense', 0.1, 'Food'),
    row('e', '2024-01-31', 'income', 10, 'Salary'),
    row('f', '2023-09-01', 'expense', 7, 'Rent'),
    row('g', '2023-08-31', 'expense', 15, 'Rent'),
  ])
  assert.equal(data.balance, 0n)
  assert.deepEqual(
    data.trends.map((item) => item.income),
    [0n, 0n, 0n, 0n, 1000n, 30n],
  )
  assert.deepEqual(
    data.trends.map((item) => item.expense),
    [700n, 0n, 0n, 0n, 0n, 30n],
  )
  assert.deepEqual(
    data.recent.map((item) => item.id),
    ['b', 'c', 'd'],
  )
  assert.deepEqual(
    data.breakdown.map((item) => [item.name, item.percentage]),
    [['Food', 100]],
  )
})

test('keeps only five recent rows but totals every expense in integer paise', () => {
  const rows = Array.from({ length: 1200 }, (_, i) =>
    row(String(i), '2024-02-14', 'expense', 0.01, i < 300 ? 'Food' : 'Travel'),
  )
  const data = summarizeDashboard(february, rows)
  assert.equal(data.spent, 1200n)
  assert.equal(formatINR(data.balance), '-₹12.00')
  assert.deepEqual(
    data.recent.map((item) => item.id),
    ['0', '1', '2', '3', '4'],
  )
  assert.deepEqual(
    data.breakdown.map((item) => [item.name, item.amount, item.percentage]),
    [
      ['Travel', 900n, 75],
      ['Food', 300n, 25],
    ],
  )
})

test('empty and income-only months have no expense shares', () => {
  const empty = summarizeDashboard(february, [])
  assert.deepEqual([empty.income, empty.spent, empty.balance], [0n, 0n, 0n])
  assert.deepEqual(empty.recent, [])
  assert.deepEqual(empty.breakdown, [])
  const income = summarizeDashboard(february, [row('a', '2024-02-01', 'income', 1.01, 'Salary')])
  assert.equal(income.balance, 101n)
  assert.deepEqual(income.breakdown, [])
})
