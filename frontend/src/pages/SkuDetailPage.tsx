import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api/client'
import type { SkuDetail } from '../api/types'
import { RiskBadge } from '../components/Badge'
import { Card } from '../components/Cards'

function fmt(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return '—'
  return String(Math.round(n))
}

function fmt1(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return '—'
  return n.toFixed(1)
}

export function SkuDetailPage() {
  const { skuId, locationId } = useParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [detail, setDetail] = useState<SkuDetail | null>(null)
  const [override, setOverride] = useState<string>('')
  const [saving, setSaving] = useState(false)

  const keyOk = !!(skuId && locationId)

  async function load() {
    if (!keyOk) return
    setLoading(true)
    setError(null)
    try {
      const d = await api.skuDetail(skuId!, locationId!)
      setDetail(d)
      setOverride(d.manual_weekly_override_units == null ? '' : String(Math.round(d.manual_weekly_override_units)))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skuId, locationId])

  const chartData = useMemo(() => {
    if (!detail) return []
    return detail.recent_sales.map((p) => ({
      week: p.week_start.slice(5),
      units: p.units_sold,
    }))
  }, [detail])

  async function saveOverride() {
    if (!detail) return
    setSaving(true)
    setError(null)
    try {
      const v = override.trim()
      const num = v === '' ? null : Number(v)
      if (num != null && (!Number.isFinite(num) || num < 0)) {
        throw new Error('Override must be a non-negative number (weekly units) or blank to clear.')
      }
      await api.setForecastOverride(detail.sku_id, detail.location_id, num)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  if (!keyOk) {
    return (
      <Card title="Not found">
        <div className="text-sm text-slate-700">Missing SKU or location in URL.</div>
        <div className="mt-3">
          <Link to="/dashboard" className="text-sm font-semibold text-slate-900 hover:underline">
            Back to dashboard
          </Link>
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xl font-semibold">SKU Detail</div>
          <div className="mt-1 text-sm text-slate-600">
            Drilldown for a single SKU at a single location.
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/dashboard"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Back
          </Link>
        </div>
      </div>

      {error ? (
        <Card title="Issue" className="border-rose-200">
          <div className="text-sm text-rose-700">{error}</div>
        </Card>
      ) : null}

      {loading || !detail ? (
        <Card title="Loading">
          <div className="text-sm text-slate-600">Loading…</div>
        </Card>
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-lg font-semibold">{detail.sku_name}</div>
                <div className="mt-1 text-sm text-slate-600">
                  <span className="font-semibold text-slate-800">{detail.sku_id}</span> •{' '}
                  <span className="font-semibold text-slate-800">{detail.location_id}</span> • Supplier{' '}
                  <span className="font-semibold text-slate-800">{detail.supplier_id}</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <RiskBadge status={detail.risk_status} />
                  <span className="text-sm text-slate-700">{detail.risk_reason}</span>
                </div>
                {detail.data_quality_flags.length ? (
                  <div className="mt-2 text-xs text-slate-500">
                    Data quality flags: {detail.data_quality_flags.join(', ')}
                  </div>
                ) : null}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">As of</div>
                <div className="mt-1 text-sm font-semibold text-slate-800">{detail.as_of}</div>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card title="Inventory position">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs font-semibold text-slate-600">On hand</div>
                  <div className="mt-1 text-lg font-semibold">{fmt(detail.current_on_hand_units)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Inbound total</div>
                  <div className="mt-1 text-lg font-semibold">{fmt(detail.inbound_total_units)}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Next: {detail.next_inbound_date ?? '—'} ({fmt(detail.next_inbound_units)})
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Inv. position</div>
                  <div className="mt-1 text-lg font-semibold">{fmt(detail.inventory_position_units)}</div>
                  <div className="mt-1 text-xs text-slate-500">Includes inbound within lead time</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Projected stockout</div>
                  <div className="mt-1 text-lg font-semibold text-rose-700">
                    {detail.projected_stockout_date ?? '—'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">DOC: {fmt1(detail.projected_days_of_cover)} days</div>
                </div>
              </div>
            </Card>

            <Card title="Demand & forecast">
              <div className="text-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-600">Forecast (weekly)</div>
                    <div className="mt-1 text-lg font-semibold">{fmt(detail.weekly_forecast_units)}</div>
                    <div className="mt-1 text-xs text-slate-500">Method: {detail.forecast_method}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-slate-600">Avg daily</div>
                    <div className="mt-1 text-lg font-semibold">{fmt1(detail.avg_daily_demand_units)}</div>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="text-xs font-semibold text-slate-600">Manual override (weekly units)</div>
                  <div className="mt-1 flex gap-2">
                    <input
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                      placeholder="Leave blank for automatic"
                      value={override}
                      onChange={(e) => setOverride(e.target.value)}
                    />
                    <button
                      className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      onClick={() => void saveOverride()}
                      disabled={saving}
                    >
                      {saving ? 'Saving…' : 'Apply'}
                    </button>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Use this when you have market intel (promo, distribution changes, supply constraints).
                  </div>
                </div>
              </div>
            </Card>

            <Card title="Reorder recommendation">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs font-semibold text-slate-600">Lead time</div>
                  <div className="mt-1 text-lg font-semibold">{detail.lead_time_days ?? '—'} days</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Safety stock</div>
                  <div className="mt-1 text-lg font-semibold">{detail.safety_stock_days ?? '—'} days</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Reorder point</div>
                  <div className="mt-1 text-lg font-semibold">{fmt(detail.reorder_point_units)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Target stock</div>
                  <div className="mt-1 text-lg font-semibold">{fmt(detail.target_stock_level_units)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Case pack</div>
                  <div className="mt-1 text-lg font-semibold">{detail.case_pack == null ? '—' : fmt(detail.case_pack)}</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-600">Min order qty</div>
                  <div className="mt-1 text-lg font-semibold">{detail.min_order_qty == null ? '—' : fmt(detail.min_order_qty)}</div>
                </div>
                <div className="col-span-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recommended order</div>
                  <div className="mt-1 text-2xl font-semibold text-slate-900">
                    {detail.recommended_order_qty_units == null ? '—' : fmt(detail.recommended_order_qty_units)} units
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Rounded to case pack and respecting MOQ (when present).
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <Card title="Planning explanation (plain English)">
            <div className="space-y-2 text-sm text-slate-700">
              <div>
                <span className="font-semibold text-slate-900">1) Forecast</span>: {fmt(detail.weekly_forecast_units)} units/week
                {detail.forecast_method === 'manual_override' ? ' (manual override)' : ' (weighted avg of recent weeks)'} →{' '}
                <span className="font-semibold text-slate-900">{fmt1(detail.avg_daily_demand_units)}</span> units/day.
              </div>
              <div>
                <span className="font-semibold text-slate-900">2) Reorder point</span>: lead time demand + safety stock
                {' '}= ({detail.lead_time_days ?? '—'} days × {fmt1(detail.avg_daily_demand_units)}/day) + ({detail.safety_stock_days ?? '—'} days × {fmt1(detail.avg_daily_demand_units)}/day)
                {' '}= <span className="font-semibold text-slate-900">{fmt(detail.reorder_point_units)}</span> units.
              </div>
              <div>
                <span className="font-semibold text-slate-900">3) Inventory position</span>: on hand + inbound arriving within lead time
                {' '}= {fmt(detail.current_on_hand_units)} + {fmt(detail.inbound_within_lead_time_units)} ={' '}
                <span className="font-semibold text-slate-900">{fmt(detail.inventory_position_units)}</span> units.
              </div>
              <div>
                <span className="font-semibold text-slate-900">4) Target stock</span>: target days-of-cover × daily demand
                {' '}= ({detail.target_days_of_cover ?? '—'} days × {fmt1(detail.avg_daily_demand_units)}/day)
                {' '}= <span className="font-semibold text-slate-900">{fmt(detail.target_stock_level_units)}</span> units.
              </div>
              <div>
                <span className="font-semibold text-slate-900">5) Recommended order</span>: max(0, target − position), then round up to case pack and apply MOQ
                {' '}→ <span className="font-semibold text-slate-900">{detail.recommended_order_qty_units == null ? '—' : fmt(detail.recommended_order_qty_units)}</span> units.
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-600">
                <div className="font-semibold text-slate-700">Why flagged?</div>
                <div className="mt-1">{detail.risk_reason}</div>
                {detail.next_inbound_date ? (
                  <div className="mt-1">
                    Next inbound: <span className="font-semibold">{detail.next_inbound_date}</span> ({fmt(detail.next_inbound_units)} units)
                  </div>
                ) : (
                  <div className="mt-1">Next inbound: <span className="font-semibold">none</span></div>
                )}
              </div>
            </div>
          </Card>

          <Card title="Recent weekly sales (last 8–12 weeks)">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="units" stroke="#0f172a" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

