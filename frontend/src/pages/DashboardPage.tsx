import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { ExceptionRow, RiskStatus } from '../api/types'
import { KpiCard, Card } from '../components/Cards'
import { RiskBadge } from '../components/Badge'
import { Table, Td } from '../components/Table'

type Filters = {
  location_id: string
  supplier_id: string
  risk_status: string
  sku_q: string
  exclude_healthy: boolean
}

const riskOptions: Array<{ id: string; label: string }> = [
  { id: '', label: 'All statuses' },
  { id: 'Expedite', label: 'Expedite' },
  { id: 'Order Now', label: 'Order Now' },
  { id: 'Watch', label: 'Watch' },
  { id: 'Missing Inputs', label: 'Missing Inputs' },
  { id: 'Healthy', label: 'Healthy' },
]

function uniq(items: string[]) {
  return Array.from(new Set(items)).sort()
}

export function DashboardPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [kpis, setKpis] = useState<Awaited<ReturnType<typeof api.kpis>> | null>(null)
  const [rows, setRows] = useState<ExceptionRow[]>([])
  const [signals, setSignals] = useState<Awaited<ReturnType<typeof api.dataQualitySignals>> | null>(null)

  const [filters, setFilters] = useState<Filters>({
    location_id: '',
    supplier_id: '',
    risk_status: '',
    sku_q: '',
    exclude_healthy: true,
  })

  const locations = useMemo(() => uniq(rows.map((r) => r.location_id)), [rows])
  const suppliers = useMemo(() => uniq(rows.map((r) => r.supplier_id)), [rows])

  async function refresh() {
    setLoading(true)
    setError(null)
    try {
      const [k, ex, sig] = await Promise.all([
        api.kpis(),
        api.exceptions(filters),
        api.dataQualitySignals(),
      ])
      setKpis(k)
      setRows(ex.rows)
      setSignals(sig)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.location_id, filters.supplier_id, filters.risk_status, filters.exclude_healthy])

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xl font-semibold">Dashboard</div>
          <div className="mt-1 text-sm text-slate-600">
            Exception-based view for today’s planning cycle.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            onClick={() => void refresh()}
          >
            Refresh
          </button>
          <Link
            to="/data"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Load / Upload Data
          </Link>
        </div>
      </div>

      {error ? (
        <Card title="Action required" className="border-rose-200">
          <div className="text-sm text-rose-700">
            {error.includes('No dataset loaded')
              ? 'No dataset is loaded yet. Go to Data and click “Load sample scenario”.'
              : error}
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total SKU-locations" value={kpis?.total_sku_locations ?? '—'} sub={`As of ${kpis?.as_of ?? '—'}`} />
        <KpiCard label="At risk" value={kpis?.at_risk_sku_locations ?? '—'} sub="Non-healthy statuses" />
        <KpiCard label="Order now" value={kpis?.order_now_sku_locations ?? '—'} sub="Below reorder point" />
        <KpiCard label="Expedite" value={kpis?.expedite_sku_locations ?? '—'} sub="Stockout before replenishment" />
      </div>

      <Card title="Filters">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <label className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">Location</div>
            <select
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              value={filters.location_id}
              onChange={(e) => setFilters((f) => ({ ...f, location_id: e.target.value }))}
            >
              <option value="">All locations</option>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">Supplier</div>
            <select
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              value={filters.supplier_id}
              onChange={(e) => setFilters((f) => ({ ...f, supplier_id: e.target.value }))}
            >
              <option value="">All suppliers</option>
              {suppliers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">Risk status</div>
            <select
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              value={filters.risk_status}
              onChange={(e) => setFilters((f) => ({ ...f, risk_status: e.target.value }))}
            >
              {riskOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <div className="mt-1 text-xs text-slate-500">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={filters.exclude_healthy}
                  onChange={(e) => setFilters((f) => ({ ...f, exclude_healthy: e.target.checked }))}
                />
                Hide Healthy
              </label>
            </div>
          </label>

          <label className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">SKU search</div>
            <div className="flex gap-2">
              <input
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                placeholder="e.g., SKU-002 or Cola"
                value={filters.sku_q}
                onChange={(e) => setFilters((f) => ({ ...f, sku_q: e.target.value }))}
              />
              <button
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                onClick={() => void refresh()}
              >
                Search
              </button>
            </div>
          </label>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-800">Planner exceptions</div>
            <div className="text-xs text-slate-500">{loading ? 'Loading…' : `${rows.length} rows`}</div>
          </div>
          <Table headers={['Status', 'SKU', 'Location', 'On hand', 'Inbound', 'Forecast/wk', 'DOC', 'Rec. order', 'Why flagged?']}>
            {rows.map((r) => (
              <tr key={`${r.sku_id}-${r.location_id}`} className={r.data_quality_flags.length ? 'bg-slate-50' : ''}>
                <Td className="whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <RiskBadge status={r.risk_status as RiskStatus} />
                    {r.data_quality_flags.length ? (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        DQ
                      </span>
                    ) : null}
                  </div>
                </Td>
                <Td>
                  <Link className="font-semibold text-slate-900 hover:underline" to={`/sku/${r.sku_id}/${r.location_id}`}>
                    {r.sku_name}
                  </Link>
                  <div className="text-xs text-slate-500">{r.sku_id}</div>
                </Td>
                <Td className="whitespace-nowrap">{r.location_id}</Td>
                <Td className="whitespace-nowrap">{Math.round(r.current_on_hand_units)}</Td>
                <Td className="whitespace-nowrap">
                  {Math.round(r.inbound_total_units)}
                  {r.next_inbound_date ? <div className="text-xs text-slate-500">Next: {r.next_inbound_date}</div> : null}
                </Td>
                <Td className="whitespace-nowrap">{Math.round(r.weekly_forecast_units)}</Td>
                <Td className="whitespace-nowrap">{r.projected_days_of_cover == null ? '—' : r.projected_days_of_cover.toFixed(1)}</Td>
                <Td className="whitespace-nowrap font-semibold">
                  {r.recommended_order_qty_units == null ? '—' : Math.round(r.recommended_order_qty_units)}
                </Td>
                <Td className="min-w-[420px] text-slate-700">
                  <div>{r.risk_reason}</div>
                  {r.data_quality_flags.length ? (
                    <div className="mt-1 text-xs text-slate-500">Data quality: {r.data_quality_flags.join(', ')}</div>
                  ) : null}
                </Td>
              </tr>
            ))}
          </Table>
        </div>

        <div className="space-y-4">
          <Card title="About this app">
            <div className="text-sm text-slate-700">
              This app simulates a supply planner workflow: combining inventory, recent sales, supplier lead times, and
              inbound orders to highlight reorder and expedite decisions.
            </div>
          </Card>

          <Card title="Scenario notes (talk track)">
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li>Some SKUs are low but safe because an inbound PO arrives before stockout.</li>
              <li>Some SKUs need reorder now because inventory position is below reorder point.</li>
              <li>Some SKUs need expedite because lead time is too long relative to projected stockout.</li>
              <li>Some SKUs are healthy even with moderate sales due to strong days-of-cover.</li>
            </ul>
          </Card>

          <Card title="Data quality & recurring issues">
            <div className="text-sm text-slate-700">
              These signals help you focus master-data and supplier cadence cleanups (not just firefighting).
            </div>
            <div className="mt-3 space-y-2">
              {signals?.signals?.length ? (
                signals.signals.map((s) => (
                  <div key={`${s.supplier_id}-${s.location_id}`} className="rounded-md border border-slate-200 p-3">
                    <div className="text-sm font-semibold">{s.supplier_id} • {s.location_id}</div>
                    <div className="mt-1 text-xs text-slate-600">
                      Expedite: {s.expedite_count} • Order now: {s.order_now_count} • Missing inputs: {s.missing_inputs_count}
                    </div>
                    <div className="mt-2 text-xs text-slate-600">{s.note}</div>
                  </div>
                ))
              ) : (
                <div className="text-sm text-slate-500">No signals yet (load data first).</div>
              )}
            </div>
          </Card>

          <Card title="Shortcuts">
            <div className="grid grid-cols-1 gap-2">
              <Link
                to="/expedite"
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
              >
                Open Expedite Queue
              </Link>
              <Link
                to="/supplier-export"
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
              >
                Build Supplier Export
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

