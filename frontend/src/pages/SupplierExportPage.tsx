import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import type { SupplierOrderRow } from '../api/types'
import { Card } from '../components/Cards'
import { Table, Td } from '../components/Table'
import { RiskBadge } from '../components/Badge'

function uniq(items: string[]) {
  return Array.from(new Set(items)).sort()
}

export function SupplierExportPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<SupplierOrderRow[]>([])
  const [asOf, setAsOf] = useState<string>('—')
  const [supplierFilter, setSupplierFilter] = useState<string>('')

  useEffect(() => {
    async function run() {
      setLoading(true)
      setError(null)
      try {
        const res = await api.supplierExport()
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

  const suppliers = useMemo(() => uniq(rows.map((r) => r.supplier_id)), [rows])
  const visible = useMemo(
    () => (supplierFilter ? rows.filter((r) => r.supplier_id === supplierFilter) : rows),
    [rows, supplierFilter],
  )

  const totalUnits = useMemo(() => visible.reduce((sum, r) => sum + (r.recommended_order_qty_units || 0), 0), [visible])

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xl font-semibold">Supplier Export</div>
          <div className="mt-1 text-sm text-slate-600">
            Recommended orders based on target days-of-cover. <span className="text-slate-500">As of {asOf}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={api.supplierExportCsvUrl()}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Download CSV
          </a>
        </div>
      </div>

      {error ? (
        <Card title="Action required" className="border-rose-200">
          <div className="text-sm text-rose-700">{error}</div>
        </Card>
      ) : null}

      <Card title="Filters">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">Supplier</div>
            <select
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
            >
              <option value="">All suppliers</option>
              {suppliers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">Rows</div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              {loading ? 'Loading…' : `${visible.length} lines`}
            </div>
          </div>
          <div className="text-sm">
            <div className="mb-1 text-xs font-semibold text-slate-600">Total units</div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              {loading ? '—' : Math.round(totalUnits)}
            </div>
          </div>
        </div>
      </Card>

      <Table headers={['Supplier', 'SKU', 'Location', 'Qty (units)', 'Case pack', 'MOQ', 'Risk', 'Reason']}>
        {visible.map((r) => (
          <tr key={`${r.supplier_id}-${r.sku_id}-${r.location_id}`}>
            <Td className="whitespace-nowrap">
              <div className="font-semibold">{r.supplier_id}</div>
              <div className="text-xs text-slate-500">{r.supplier_name}</div>
            </Td>
            <Td>
              <div className="font-semibold text-slate-900">{r.sku_name}</div>
              <div className="text-xs text-slate-500">{r.sku_id}</div>
            </Td>
            <Td className="whitespace-nowrap">{r.location_id}</Td>
            <Td className="whitespace-nowrap font-semibold">{Math.round(r.recommended_order_qty_units)}</Td>
            <Td className="whitespace-nowrap">{r.case_pack == null ? '—' : Math.round(r.case_pack)}</Td>
            <Td className="whitespace-nowrap">{r.min_order_qty == null ? '—' : Math.round(r.min_order_qty)}</Td>
            <Td className="whitespace-nowrap">
              <RiskBadge status={r.risk_status} />
            </Td>
            <Td className="min-w-[420px] text-slate-700">{r.risk_reason}</Td>
          </tr>
        ))}
      </Table>
    </div>
  )
}

