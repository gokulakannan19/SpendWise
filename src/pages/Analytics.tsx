import { useEffect, useState } from 'react'
import { useOnlineStatus } from '../useOnlineStatus'
import { Download } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { calendarRange, reportCsv, type DateRange } from '../analyticsData'
import { formatINR } from '../dashboardData'
import { getAnalytics } from '../services/dashboard'
import { displayDate } from '../services/transactions'

type Report = Awaited<ReturnType<typeof getAnalytics>>

const axisAmount = new Intl.NumberFormat('en-IN', { notation: 'compact', currency: 'INR', style: 'currency' })
  .format
const chartAmount = new Intl.NumberFormat('en-IN', { currency: 'INR', style: 'currency' }).format

function percent(value: number | null) {
  return value === null ? 'N/A' : `${value.toFixed(1)}%`
}

function exportCsv(report: Report, range: DateRange) {
  const blob = new Blob([reportCsv(report.rows)], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `spendwise-${range.from}-${range.to}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Summary({ report }: { report: Report }) {
  const cards = [
    {
      label: 'Total income',
      value: formatINR(report.income),
      color: 'text-emerald-700 dark:text-emerald-400',
    },
    { label: 'Total expenses', value: formatINR(report.spent), color: 'text-rose-700 dark:text-rose-300' },
    { label: 'Net income', value: formatINR(report.balance), color: '' },
    {
      label: 'Estimated savings rate',
      value: percent(report.savingsRate),
      color: 'text-violet-700 dark:text-violet-300',
    },
  ]
  return (
    <div>
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map((card) => (
          <div className="panel p-4" key={card.label}>
            <dt className="text-sm text-slate-600 dark:text-slate-300">{card.label}</dt>
            <dd className={`mt-2 wrap-anywhere text-lg font-bold sm:text-xl ${card.color}`}>{card.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        Savings rate estimates the share of recorded income left after expenses, not savings goal
        contributions.
      </p>
    </div>
  )
}

function Trends({ report }: { report: Report }) {
  const tooltip = (
    <Tooltip
      formatter={(value) => chartAmount(Number(value))}
      contentStyle={{ color: '#0f172a', borderRadius: 12 }}
    />
  )
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="panel min-w-0 p-4">
        <h2 className="mb-4 font-semibold">Monthly income vs expenses</h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={report.monthly} accessibilityLayer>
            <CartesianGrid vertical={false} strokeOpacity={0.25} />
            <XAxis stroke="currentColor" dataKey="label" fontSize={11} minTickGap={8} />
            <YAxis stroke="currentColor" tickFormatter={axisAmount} fontSize={11} width={56} />
            {tooltip}
            <Legend />
            <Bar name="Income" dataKey="income" fill="#10b981" maxBarSize={46} radius={[5, 5, 0, 0]} />
            <Bar name="Expenses" dataKey="expense" fill="#f43f5e" maxBarSize={46} radius={[5, 5, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>
      <section className="panel min-w-0 p-4">
        <h2 className="mb-4 font-semibold">Daily spending</h2>
        {report.spent === 0n ? (
          <p>No expenses in this period.</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={report.daily} accessibilityLayer>
              <CartesianGrid vertical={false} strokeOpacity={0.25} />
              <XAxis
                stroke="currentColor"
                dataKey="day"
                tickFormatter={displayDate}
                fontSize={11}
                minTickGap={12}
              />
              <YAxis stroke="currentColor" tickFormatter={axisAmount} fontSize={11} width={56} />
              {tooltip}
              <Legend />
              <Line
                name="Expenses"
                dataKey="expense"
                stroke="#8b5cf6"
                strokeWidth={2}
                dot={report.daily.length < 32}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </section>
    </div>
  )
}

function Categories({ breakdown }: Pick<Report, 'breakdown'>) {
  if (!breakdown.length) return <p className="panel p-5">No expense categories to report for this period.</p>
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="panel p-5">
        <h2 className="mb-4 font-semibold">Spending by category</h2>
        <ul className="space-y-4 text-sm">
          {breakdown.map((item) => (
            <li key={item.id}>
              <div className="mb-2 flex flex-wrap justify-between gap-1 wrap-anywhere">
                <span>
                  {item.name} ({percent(item.percentage)})
                </span>
                <strong>{formatINR(item.amount)}</strong>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-violet-500"
                  style={{ width: `${item.percentage}%`, backgroundColor: item.color ?? undefined }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel p-5">
        <h2 className="mb-4 font-semibold">Top 5 spending categories</h2>
        <ol className="space-y-4 text-sm">
          {breakdown.slice(0, 5).map((item, index) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3">
              <span className="rounded-lg bg-violet-100 px-3 py-2 font-bold text-violet-800">
                {index + 1}
              </span>
              <span className="flex-1 wrap-anywhere">{item.name}</span>
              <div className="text-right">
                <strong>{formatINR(item.amount)}</strong>
                <p>{percent(item.percentage)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function Comparison({ comparison }: Pick<Report, 'comparison'>) {
  const { current, previous, difference, change } = comparison
  return (
    <section className="panel p-5">
      <h2 className="font-semibold">Expense comparison</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Current vs previous calendar month, independent of the report dates.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-4 wrap-anywhere text-sm lg:grid-cols-4">
        <div>
          <dt>{current.label}</dt>
          <dd className="font-semibold">{formatINR(current.expense)}</dd>
        </div>
        <div>
          <dt>{previous.label}</dt>
          <dd className="font-semibold">{formatINR(previous.expense)}</dd>
        </div>
        <div>
          <dt>Difference</dt>
          <dd className="font-semibold">{formatINR(difference)}</dd>
        </div>
        <div>
          <dt>Change</dt>
          <dd className="font-semibold">{percent(change)}</dd>
        </div>
      </dl>
    </section>
  )
}

export default function Analytics({ userId }: { userId: string }) {
  const online = useOnlineStatus()
  const [preset, setPreset] = useState('1')
  const [range, setRange] = useState(() => calendarRange(new Date(), 1))
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  function selectPreset(value: string) {
    setPreset(value)
    if (value === 'custom') return
    const today = new Date()
    setRange(value === 'previous' ? calendarRange(today, 1, -1) : calendarRange(today, Number(value)))
  }

  useEffect(() => {
    setReport(null)
    setError('')
    if (!online) return
    if (range.from.length !== 10 || range.to.length !== 10 || range.from > range.to) {
      setError('Choose both dates, with the end date on or after the start date.')
      return
    }
    const controller = new AbortController()
    getAnalytics(userId, range, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setReport(data)
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : 'Could not load the report.')
      })
    return () => controller.abort()
  }, [userId, range, retry, online])

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <button
          disabled={!report?.rows.length}
          onClick={() => report && exportCsv(report, range)}
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download size={16} /> Export CSV
        </button>
      </header>
      <fieldset
        disabled={!online}
        aria-label="Report dates"
        className="transaction-form panel flex flex-wrap items-end gap-4 p-4"
      >
        <label className="min-w-40 flex-1">
          Report period
          <select value={preset} onChange={(event) => selectPreset(event.target.value)}>
            <option value="1">Current month</option>
            <option value="previous">Previous month</option>
            <option value="3">Last 3 months</option>
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
            <option value="custom">Custom date range</option>
          </select>
        </label>
        {preset === 'custom' ? (
          <>
            <label className="min-w-36 flex-1">
              From
              <input
                type="date"
                required
                value={range.from}
                onChange={(event) => setRange({ ...range, from: event.target.value })}
              />
            </label>
            <label className="min-w-36 flex-1">
              To
              <input
                type="date"
                required
                value={range.to}
                onChange={(event) => setRange({ ...range, to: event.target.value })}
              />
            </label>
          </>
        ) : (
          <p className="py-2 text-sm">
            {displayDate(range.from)} to {displayDate(range.to)}
          </p>
        )}
      </fieldset>
      {!online ? null : error ? (
        <p role="alert" className="text-rose-700 dark:text-rose-300">
          {error}{' '}
          <button className="cursor-pointer underline" onClick={() => setRetry((value) => value + 1)}>
            Retry
          </button>
        </p>
      ) : !report ? (
        <p role="status">Loading report...</p>
      ) : (
        <>
          <Summary report={report} />
          {report.rows.length ? (
            <>
              <Trends report={report} />
              <Categories breakdown={report.breakdown} />
            </>
          ) : (
            <p role="status" className="panel p-6 text-center">
              No transactions found. Choose another date range or add a transaction.
            </p>
          )}
          <Comparison comparison={report.comparison} />
        </>
      )}
    </div>
  )
}
