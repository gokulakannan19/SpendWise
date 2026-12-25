import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const { nextRunDate, validateSchedule } = (
  await runnerImport('./src/recurrence.ts', { configFile: false, envFile: false })
).module

test('daily and weekly runs cross calendar boundaries without shifting days', () => {
  assert.equal(nextRunDate('2025-12-31', 'daily'), '2026-01-01')
  assert.equal(nextRunDate('2024-03-10', 'daily'), '2024-03-11')
  assert.equal(nextRunDate('2024-02-25', 'weekly'), '2024-03-03')
})

test('monthly runs clamp to month end and can return to the original day', () => {
  const january = '2024-01-31'
  const february = nextRunDate(january, 'monthly')
  assert.equal(february, '2024-02-29')
  assert.equal(nextRunDate(february, 'monthly', january), '2024-03-31')
  assert.equal(nextRunDate('2025-01-31', 'monthly'), '2025-02-28')
  assert.equal(nextRunDate('2025-03-31', 'monthly'), '2025-04-30')
  assert.equal(nextRunDate('2025-12-15', 'monthly'), '2026-01-15')
})

test('yearly runs handle leap day and preserve ordinary dates', () => {
  assert.equal(nextRunDate('2024-02-29', 'yearly'), '2025-02-28')
  assert.equal(nextRunDate('2027-02-28', 'yearly', '2024-02-29'), '2028-02-29')
  assert.equal(nextRunDate('2024-09-01', 'yearly'), '2025-09-01')
})

test('rejects missing, impossible and out-of-order dates and unknown frequencies', () => {
  const start = '2025-03-01'
  for (const invalid of ['', '0000-01-01', '2025-02-29', '2025-04-31', '01/03/2025']) {
    assert.throws(() => validateSchedule(invalid, '', start, 'daily'))
    assert.throws(() => validateSchedule(start, '', invalid, 'daily'))
  }
  assert.throws(() => validateSchedule(start, '2025-04-31', start, 'daily'))
  assert.throws(() => validateSchedule(start, '2025-02-28', start, 'daily'))
  assert.throws(() => validateSchedule(start, '', '2025-02-28', 'weekly'))
  assert.throws(() => validateSchedule(start, '', start, 'hourly'))
  assert.throws(() => nextRunDate('2023-02-29', 'monthly'))
  assert.equal(validateSchedule(start, '', start, 'monthly').end_date, null)
  assert.equal(validateSchedule(start, start, start, 'daily').end_date, start)
})
