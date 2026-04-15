import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { ExpediteRow } from '../api/types'
import { Card } from '../components/Cards'
import { Table, Td } from '../components/Table'

export function ExpediteQueuePage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<ExpediteRow[]>([])
  const [asOf, setAsOf] = useState<string>('—')

  useEffect(() => {
    async function run() {
      setLoading(true)
      setError(null)
      try {
        const res = await api.expediteQueue()
        setRows(res.rows)
        setAsOf(res.as_of)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setLoading(false)
      }
    }
    void run()
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xl font-semibold">Expedite Queue</div>
          <div className="mt-1 text-sm text-slate-600">
            Items projected to stock out before the next replenishment would arrive. <span className="text-slate-500">As of {asOf}</span>
          </div>
        </div>
        <Link
          to="/dashboard"
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Back to Dashboard
        </Link>
      </div>

      {error ? (
        <Card title="Action required" className="border-rose-200">
          <div className="text-sm text-rose-700">{error}</div>
        </Card>
      ) : null}

      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-800">Ranked by urgency</div>
        <div className="text-xs text-slate-500">{loading ? 'Loading…' : `${rows.length} rows`}</div>
      </div>

      <Card title="Scenario notes (what to point out)">
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>These are the SKUs that require immediate action (expedite PO, hot order, or transfer).</li>
          <li>“Days to stockout” is based on forecasted daily demand and current + inbound supply.</li>
          <li>If next inbound arrives after stockout, the gap helps prioritize which calls happen first.</li>
        </ul>
      </Card>

      <Table headers={['Days to stockout', 'Stockout', 'SKU', 'Location', 'Supplier', 'Next inbound', 'Gap (days)', 'Recommended action', 'Why flagged?']}>
        {rows.map((r) => (
          <tr key={`${r.sku_id}-${r.location_id}`}>
            <Td className="whitespace-nowrap font-semibold text-rose-700">{r.days_until_stockout ?? '—'}</Td>
            <Td className="whitespace-nowrap font-semibold text-rose-700">{r.projected_stockout_date ?? '—'}</Td>
            <Td>
              <Link className="font-semibold text-slate-900 hover:underline" to={`/sku/${r.sku_id}/${r.location_id}`}>
                {r.sku_name}
              </Link>
              <div className="text-xs text-slate-500">{r.sku_id}</div>
            </Td>
            <Td className="whitespace-nowrap">{r.location_id}</Td>
            <Td className="whitespace-nowrap">{r.supplier_id}</Td>
            <Td className="whitespace-nowrap">{r.next_inbound_date ?? '—'}</Td>
            <Td className="whitespace-nowrap">{r.days_gap_to_next_inbound == null ? '—' : r.days_gap_to_next_inbound}</Td>
            <Td className="min-w-[320px] text-slate-800">{r.recommended_action}</Td>
            <Td className="min-w-[360px] text-slate-700">{r.risk_reason}</Td>
          </tr>
        ))}
      </Table>
    </div>
  )
}

