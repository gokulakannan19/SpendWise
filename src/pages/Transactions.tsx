import { useEffect, useState } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import { Pencil, Tag, Trash2 } from 'lucide-react'
import TransactionForm from '../components/TransactionForm'
import RecurringTransactions from '../components/RecurringTransactions'
import { icons } from '../constants/categoryIcons'
import { getCategories } from '../services/categories'
import {
  deleteTransaction,
  displayDate,
  getTransactions,
  pageSize,
  paymentMethods,
  type TransactionFilters,
} from '../services/transactions'
import type { Category, Transaction } from '../types/database'

const defaults: TransactionFilters = {
  search: '',
  type: '',
  category: '',
  from: '',
  to: '',
  paymentMethod: '',
  sort: 'newest',
}
const formatAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format

interface FilterProps {
  filters: TransactionFilters
  categories: Category[]
  onChange: (filters: TransactionFilters) => void
}

function Filters({ filters, categories, onChange }: FilterProps) {
  const options = categories.filter((item) => !filters.type || filters.type === item.type)

  return (
    <section
      aria-label="Transaction filters"
      className="panel transaction-form grid grid-cols-2 gap-3 p-4 xl:grid-cols-4 [&_label]:min-w-0 [&_input]:min-w-0"
    >
      <label className="col-span-2">
        Search description
        <input
          type="search"
          placeholder="Search transactions"
          value={filters.search}
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
        />
      </label>
      <label>
        Type
        <select
          value={filters.type}
          onChange={(event) => {
            const type = event.target.value
            const selected = categories.find((item) => item.id === filters.category)
            const category = type && selected?.type !== type ? '' : filters.category
            onChange({ ...filters, type, category })
          }}
        >
          <option value="">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
      </label>
      <label>
        Category
        <select
          value={filters.category}
          onChange={(event) => onChange({ ...filters, category: event.target.value })}
        >
          <option value="">All categories</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
              {!filters.type && ` (${item.type})`}
            </option>
          ))}
        </select>
      </label>
      <label>
        From
        <input
          type="date"
          value={filters.from}
          onChange={(event) => onChange({ ...filters, from: event.target.value })}
        />
      </label>
      <label>
        To
        <input
          type="date"
          value={filters.to}
          onChange={(event) => onChange({ ...filters, to: event.target.value })}
        />
      </label>
      <label>
        Payment method
        <select
          value={filters.paymentMethod}
          onChange={(event) => onChange({ ...filters, paymentMethod: event.target.value })}
        >
          <option value="">All methods</option>
          {paymentMethods.map((method) => (
            <option key={method}>{method}</option>
          ))}
        </select>
      </label>
      <label>
        Sort by
        <select value={filters.sort} onChange={(event) => onChange({ ...filters, sort: event.target.value })}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="highest">Highest amount</option>
          <option value="lowest">Lowest amount</option>
        </select>
      </label>
    </section>
  )
}

interface RowProps {
  item: Transaction
  category?: Category
  busy: boolean
  onEdit: () => void
  onDelete: () => void
}

function TransactionRow({ item, category, busy, onEdit, onDelete }: RowProps) {
  const income = item.type === 'income'
  const Icon = icons[category?.icon ?? 'Tag'] ?? Tag
  const title = item.description || category?.name || 'Transaction'

  return (
    <li className="panel grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-sm xl:grid-cols-[2fr_1fr_1fr_minmax(9rem,1fr)_auto] xl:rounded-none xl:border-0">
      <div className="flex min-w-0 items-center gap-3">
        <Icon
          aria-hidden="true"
          className="size-9 shrink-0 rounded-xl bg-slate-100 p-2 dark:bg-slate-800"
          style={{ color: category?.color ?? undefined }}
        />
        <div className="min-w-0 wrap-anywhere">
          <p className="font-semibold">{title}</p>
          <p className="text-slate-600 dark:text-slate-400">{category?.name ?? 'Unknown category'}</p>
        </div>
      </div>
      <time className="col-start-1 row-start-2 xl:col-auto xl:row-auto" dateTime={item.transaction_date}>
        {displayDate(item.transaction_date)}
      </time>
      <span className="col-start-1 row-start-3 xl:col-auto xl:row-auto">
        {item.payment_method ?? 'Not specified'}
      </span>
      <div
        className={`col-start-2 row-start-1 text-right xl:col-auto xl:row-auto ${income ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-300'}`}
      >
        <p className="font-semibold tabular-nums">
          {income ? '+' : '-'}
          {formatAmount(item.amount)}
        </p>
        <p className="text-xs capitalize">{item.type}</p>
      </div>
      <div className="col-start-2 row-span-2 row-start-2 flex justify-end xl:col-auto xl:row-auto">
        <button
          className="cursor-pointer rounded-lg p-3 hover:text-violet-500"
          aria-label={`Edit ${title}`}
          disabled={busy}
          onClick={onEdit}
        >
          <Pencil size={17} />
        </button>
        <button
          className="cursor-pointer rounded-lg p-3 text-rose-600 dark:text-rose-400"
          aria-label={`Delete ${title}`}
          disabled={busy}
          onClick={onDelete}
        >
          <Trash2 size={17} />
        </button>
      </div>
    </li>
  )
}

export default function Transactions({ userId }: { userId: string }) {
  const [tab, setTab] = useState('History')

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Transactions</h1>
        <div className="panel flex p-1 text-sm font-semibold">
          {['History', 'Recurring'].map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              className="cursor-pointer rounded-xl px-4 py-2 aria-pressed:bg-violet-600 aria-pressed:text-white"
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </header>
      {tab === 'Recurring' ? <RecurringTransactions userId={userId} /> : <History userId={userId} />}
    </div>
  )
}

function History({ userId }: { userId: string }) {
  const online = useOnlineStatus()
  const [categories, setCategories] = useState<Category[]>([])
  const [categoryError, setCategoryError] = useState('')
  const [filters, setFilters] = useState(defaults)
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<Transaction[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (!online) return
    let active = true
    setCategoryError('')
    getCategories(userId)
      .then((items) => {
        if (active) setCategories(items)
      })
      .catch(() => {
        if (active) setCategoryError('Could not load categories.')
      })
    return () => {
      active = false
    }
  }, [userId, refresh, online])

  useEffect(() => {
    if (!online) return
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        if (filters.from && filters.to && filters.from > filters.to) {
          throw new Error('The end date must be on or after the start date.')
        }
        const result = await getTransactions(userId, filters, page)
        if (!active) return
        const lastPage = Math.max(1, Math.ceil(result.count / pageSize))
        if (page > lastPage) {
          setPage(lastPage)
          return
        }
        setRows(result.rows)
        setCount(result.count)
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : 'Could not load transactions.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [userId, filters, page, refresh, online])

  function changeFilters(next: TransactionFilters) {
    setFilters(next)
    setPage(1)
    setMessage('')
  }

  function refreshHistory(feedback: string) {
    setEditing(null)
    setMessage(feedback)
    setRefresh((value) => value + 1)
  }

  async function remove(item: Transaction, category?: Category) {
    const title = item.description || category?.name || item.type
    if (
      !window.confirm(
        `Delete "${title}"?\n${item.type} | ${formatAmount(item.amount)} | ${displayDate(item.transaction_date)}\nThis cannot be undone.`,
      )
    )
      return
    setDeleting(true)
    setMessage('')
    try {
      await deleteTransaction(item.id)
      refreshHistory('Transaction deleted.')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not delete transaction.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Transaction history</h2>
        <button
          className="cursor-pointer text-sm font-semibold text-violet-700 dark:text-violet-300"
          disabled={!online}
          onClick={() => changeFilters(defaults)}
        >
          Clear Filters
        </button>
      </header>
      <fieldset disabled={!online} className="min-w-0">
        <Filters filters={filters} categories={categories} onChange={changeFilters} />
      </fieldset>
      {message && (
        <p role="status" className="text-emerald-700 dark:text-emerald-400">
          {message}
        </p>
      )}
      {loading ? (
        online && <p role="status">Loading transactions...</p>
      ) : error || categoryError ? (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error || categoryError}{' '}
          <button
            disabled={!online}
            className="cursor-pointer underline"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Retry
          </button>
        </p>
      ) : !rows.length ? (
        <p role="status" className="panel p-8 text-center">
          No transactions found.
        </p>
      ) : (
        <>
          <ul className="space-y-3 xl:space-y-0 xl:divide-y xl:divide-slate-200 xl:overflow-hidden xl:rounded-2xl xl:border xl:border-slate-200 dark:xl:divide-slate-800 dark:xl:border-slate-800">
            {rows.map((item) => {
              const category = categories.find((category) => category.id === item.category_id)
              return (
                <TransactionRow
                  key={item.id}
                  item={item}
                  category={category}
                  busy={deleting || !online}
                  onEdit={() => setEditing(item)}
                  onDelete={() => remove(item, category)}
                />
              )
            })}
          </ul>
          <nav aria-label="Transaction pages" className="flex items-center justify-between text-sm">
            <button
              className="panel cursor-pointer p-3 disabled:opacity-50"
              disabled={!online || page === 1 || deleting}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span>
              Page {page} of {Math.ceil(count / pageSize)}
            </span>
            <button
              className="panel cursor-pointer p-3 disabled:opacity-50"
              disabled={!online || page * pageSize >= count || deleting}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </nav>
        </>
      )}
      {editing && (
        <TransactionForm
          userId={userId}
          transaction={editing}
          initialType={editing.type}
          onClose={() => setEditing(null)}
          onSaved={() => refreshHistory('Transaction updated.')}
        />
      )}
    </div>
  )
}
