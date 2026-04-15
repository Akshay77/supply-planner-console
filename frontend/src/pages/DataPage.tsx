import { useMemo, useState } from 'react'
import { api } from '../api/client'
import { Card } from '../components/Cards'

type UploadState = {
  suppliers: File | null
  inventory: File | null
  sales_history: File | null
  inbound_pos: File | null
}

export function DataPage() {
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [files, setFiles] = useState<UploadState>({
    suppliers: null,
    inventory: null,
    sales_history: null,
    inbound_pos: null,
  })

  const canUpload = useMemo(
    () => !!(files.suppliers && files.inventory && files.sales_history && files.inbound_pos),
    [files],
  )

  async function loadSample() {
    setBusy(true)
    setErr(null)
    setMsg(null)
    try {
      const res = await api.loadSample()
      setMsg(`Loaded dataset: ${res.dataset_name} (${res.loaded_at})`)
      window.dispatchEvent(new Event('spc:dataset-changed'))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function upload() {
    if (!canUpload) return
    setBusy(true)
    setErr(null)
    setMsg(null)
    try {
      const res = await api.upload({
        suppliers: files.suppliers!,
        inventory: files.inventory!,
        sales_history: files.sales_history!,
        inbound_pos: files.inbound_pos!,
      })
      setMsg(`Uploaded dataset: ${res.dataset_name} (${res.loaded_at})`)
      window.dispatchEvent(new Event('spc:dataset-changed'))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="text-xl font-semibold">Data</div>
        <div className="mt-1 text-sm text-slate-600">
          Load the bundled sample scenario or upload your own CSVs (same column headers).
        </div>
      </div>

      {msg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Dataset loaded</div>
          <div className="mt-1 text-base font-semibold text-emerald-950">{msg}</div>
          <div className="mt-1 text-sm text-emerald-900">
            You can head to <span className="font-semibold">Dashboard</span> now—filters and KPIs will use this dataset.
          </div>
        </div>
      ) : null}
      {err ? (
        <Card title="Issue" className="border-rose-200">
          <div className="text-sm text-rose-700">{err}</div>
        </Card>
      ) : null}

      <Card title="Sample scenario">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-700">
            Includes 35 SKUs × 3 locations, 5 suppliers, inbound POs, and seeded Healthy/Watch/Order Now/Expedite cases.
          </div>
          <button
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            onClick={() => void loadSample()}
            disabled={busy}
          >
            Load sample scenario
          </button>
        </div>
        <div className="mt-2 text-xs text-slate-500">
          Sample CSVs live in <code className="rounded bg-slate-100 px-1 py-0.5">data/sample/</code>.
        </div>
      </Card>

      <Card title="Upload CSVs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(
            [
              ['suppliers', 'suppliers.csv'],
              ['inventory', 'inventory.csv'],
              ['sales_history', 'sales_history.csv'],
              ['inbound_pos', 'inbound_pos.csv'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-sm">
              <div className="mb-1 text-xs font-semibold text-slate-600">{label}</div>
              <input
                type="file"
                accept=".csv"
                className="block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-slate-800"
                onChange={(e) =>
                  setFiles((f) => ({
                    ...f,
                    [key]: e.target.files?.[0] ?? null,
                  }))
                }
              />
              <div className="mt-1 text-xs text-slate-500">{files[key]?.name ?? 'No file selected'}</div>
            </label>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
            onClick={() =>
              setFiles({ suppliers: null, inventory: null, sales_history: null, inbound_pos: null })
            }
            disabled={busy}
          >
            Clear
          </button>
          <button
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            onClick={() => void upload()}
            disabled={busy || !canUpload}
          >
            Upload & load
          </button>
        </div>
      </Card>
    </div>
  )
}

