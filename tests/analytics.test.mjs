import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const { calendarRange, compareExpenses, nextDay, reportCsv, summarizeReport } = (
  await runnerImport('./src/analyticsData.ts', { configFile: false, envFile: false })
).module

function row(date, amount, name, type = 'expense') {
  return { transaction_date: date, amount, type, category_id: name, category: { name } }
}

test('calendar presets include the whole local month across leap day and New Year', () => {
  const today = new Date(2024, 2, 31)
  assert.deepEqual(calendarRange(today, 1, -1), { from: '2024-02-01', to: '2024-02-29' })
  assert.equal(nextDay('2024-02-29'), '2024-03-01')
  for (const [months, from] of [
    [1, '2024-03-01'],
    [3, '2024-01-01'],
    [6, '2023-10-01'],
    [12, '2023-04-01'],
  ]) {
    assert.deepEqual(calendarRange(today, months), { from, to: '2024-03-31' })
  }
})

test('partial months, empty days, exact totals and ranked expense shares', () => {
  const rows = [
    row('2024-01-31', 100, 'Salary', 'income'),
    ...Array.from({ length: 1200 }, () => row('2024-01-31', 0.01, 'Food')),
    ...[1, 3, 2, 5, 4].map((value) => row('2024-03-01', value, String(value))),
  ]
  const report = summarizeReport(rows, { from: '2024-01-31', to: '2024-03-01' })
  assert.equal(report.income, 10000n)
  assert.equal(report.spent, 2700n)
  assert.equal(report.balance, 7300n)
  assert.equal(report.savingsRate, 73)
  assert.deepEqual(
    report.monthly.map((m) => [m.income, m.expense]),
    [
      [100, 12],
      [0, 0],
      [0, 15],
    ],
  )
  assert.equal(report.daily.length, 31)
  assert.deepEqual(report.daily[29], { day: '2024-02-29', expense: 0 })
  assert.deepEqual(report.daily[30], { day: '2024-03-01', expense: 15 })
  assert.deepEqual(
    report.breakdown.slice(0, 5).map((item) => item.name),
    ['Food', '5', '4', '3', '2'],
  )
  assert.equal(report.breakdown[0].percentage, (12 / 27) * 100)
})

test('comparison excludes income and reports undefined rates as null', () => {
  const today = new Date(2025, 0, 1)
  const rows = [
    row('2024-12-31', 20, 'Food'),
    row('2025-01-01', 15, 'Food'),
    row('2025-01-01', 100, 'Pay', 'income'),
  ]
  const comparison = compareExpenses(rows, today)
  assert.equal(comparison.difference, -500n)
  assert.equal(comparison.change, -25)
  assert.equal(compareExpenses(rows.slice(1), today).change, null)
  assert.equal(summarizeReport([], calendarRange(today, 1)).savingsRate, null)
})

test('CSV preserves decimal amounts, quotes, Unicode and newlines and neutralizes formulas', () => {
  const item = { ...row('2024-01-01', 10.2, 'Tea, "₹"'), description: 'a\nb', payment_method: '@test' }
  assert.equal(
    reportCsv([item]),
    `\uFEFFDate,Type,Category,Description,Amount,Payment Method\r\n2024-01-01,expense,"Tea, ""₹""","a\nb",10.20,"'@test"`,
  )
  for (const text of ['=1', '  +1', '-1', '\t@x', '\r=1', '\n=2', '\u001f=1', '\u0085+1']) {
    assert.ok(reportCsv([{ ...item, description: text }]).includes(`,"'${text}",`))
  }
})
