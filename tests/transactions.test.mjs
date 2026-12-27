import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

// Exercise the real query builder with local responses, never the project's credentials.
const config = {
  configFile: false,
  envFile: false,
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://localhost:51999'),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_fixture'),
    'navigator.onLine': 'true',
    'window.fetch': 'globalThis.fetch',
  },
}
const { parseAmount, parseDate } = (await runnerImport('./src/services/transactions.ts', config)).module
const { getReportRows } = (await runnerImport('./src/services/dashboard.ts', config)).module
const { exportMyData, deleteMyAccount } = (await runnerImport('./src/services/account.ts', config)).module

test('exports all six tables across capped pages with ownership, IDs and timestamps intact', async (t) => {
  const tables = ['categories', 'transactions', 'budgets', 'recurring_transactions', 'savings_goals', 'savings_contributions']
  const rows = [
    { user_id: 'owner', id: 'a', created_at: '2026-12-26T01:00:00Z' },
    { user_id: 'owner', id: 'b', category_id: 'a', amount: 12.50 },
  ]
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { searchParams } = new URL(url)
    assert.equal(searchParams.get('user_id'), 'eq.owner')
    assert.equal(searchParams.get('order'), 'id.asc')
    const offset = Number(searchParams.get('offset'))
    return Response.json([rows[offset]], { headers: { 'Content-Range': `${offset}-${offset}/2` } })
  })
  const result = await exportMyData('owner', new AbortController().signal)
  assert.ok(Date.parse(result.exported_at))
  for (const table of tables) assert.deepEqual(result[table], rows)
})

test('rejects another owner, overlapping pages and incomplete exports', async (t) => {
  const row = { user_id: 'owner', id: 'a' }
  const fetch = t.mock.method(globalThis, 'fetch')
  for (const second of [[{ id: 'b', user_id: 'other' }], [row], []]) {
    const pages = [[row], second]
    fetch.mock.mockImplementation(async () =>
      Response.json(pages.shift(), { headers: { 'Content-Range': '0-0/2' } }))
    await assert.rejects(exportMyData('owner', new AbortController().signal), /verify|incomplete/)
  }
})

test('requires confirmation, sends no target ID and rejects failed or unconfirmed deletion', async (t) => {
  const responses = [
    Response.json({ code: 'PT401' }, { status: 401 }),
    Response.json(false),
  ]
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).pathname, '/rest/v1/rpc/delete_my_account')
    assert.deepEqual(JSON.parse(init.body), { confirmation: 'DELETE' })
    return responses.shift()
  })
  await assert.rejects(deleteMyAccount(''), /Type DELETE/)
  assert.equal(fetch.mock.callCount(), 0)
  await assert.rejects(deleteMyAccount('DELETE'), /log in with your password/)
  await assert.rejects(deleteMyAccount('DELETE'), /Could not confirm/)
})

test('accepts paise and the database limit but rejects rounding, overflow and invalid amounts', () => {
  assert.equal(parseAmount(' .01 '), 0.01)
  assert.equal(parseAmount('9999999999.99'), 9999999999.99)
  for (const invalid of ['', '0.00', '-1', '1.001', '10000000000', '1e2', 'NaN', 'Infinity']) {
    assert.throws(() => parseAmount(invalid))
  }
})

test('transaction dates round-trip leap day and reject calendar rollover', () => {
  assert.equal(parseDate('29/02/2024'), '2024-02-29')
  for (const invalid of ['29/02/2025', '31/04/2026', '01/01/0000', '2025-01-01']) {
    assert.throws(() => parseDate(invalid))
  }
})

function loadFebruary() {
  return getReportRows('owner', '2024-02-01', '2024-03-01', new AbortController().signal)
}

test('fetches every report row even when the API caps pages below the requested size', async (t) => {
  const rows = Array.from({ length: 1201 }, (_, id) => ({ id: String(id), amount: 0.01 }))
  const offsets = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const query = new URL(url).searchParams
    assert.equal(query.get('user_id'), 'eq.owner')
    assert.deepEqual(query.getAll('transaction_date'), ['gte.2024-02-01', 'lt.2024-03-01'])
    const start = Number(query.get('offset'))
    offsets.push(start)
    const page = rows.slice(start, start + 300)
    return Response.json(page, {
      headers: { 'Content-Range': `${start}-${start + page.length - 1}/${rows.length}` },
    })
  })
  assert.deepEqual(await loadFebruary(), rows)
  assert.deepEqual(offsets, [0, 300, 600, 900, 1200])
})

test('rejects overlapping report pages even if the total count stays unchanged', async (t) => {
  const pages = [
    [{ id: 'a' }, { id: 'b' }],
    [{ id: 'b' }, { id: 'c' }],
  ]
  t.mock.method(globalThis, 'fetch', async () => {
    const page = pages.shift()
    return Response.json(page, { headers: { 'Content-Range': pages.length ? '0-1/4' : '2-3/4' } })
  })
  await assert.rejects(loadFebruary(), /changed while loading/)
})

test('does not return a partial report when the result count changes', async (t) => {
  let page = 0
  t.mock.method(globalThis, 'fetch', async () => {
    page++
    return Response.json([{ id: String(page) }], {
      headers: { 'Content-Range': page === 1 ? '0-0/3' : '1-1/2' },
    })
  })
  await assert.rejects(loadFebruary(), /changed while loading/)
})
