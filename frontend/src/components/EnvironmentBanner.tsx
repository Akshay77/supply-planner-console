import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api/client'

type EnvInfo = {
  dataset: string
  asOf: string | null
}

export function EnvironmentBanner() {
  const location = useLocation()
  const [info, setInfo] = useState<EnvInfo>({ dataset: '—', asOf: null })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function run() {
      try {
        const [h, k] = await Promise.all([api.health(), api.kpis().catch(() => null)])
        if (cancelled) return
        setInfo({ dataset: h.dataset, asOf: k?.as_of ?? null })
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
      }
    }
    void run()

    const onDatasetChanged = () => void run()
    window.addEventListener('spc:dataset-changed', onDatasetChanged)

    return () => {
      cancelled = true
      window.removeEventListener('spc:dataset-changed', onDatasetChanged)
    }
  }, [])

  const isLoaded = useMemo(() => info.dataset && info.dataset !== 'None' && info.dataset !== '—', [info.dataset])
  const onDataPage = location.pathname === '/data'

  return (
    <div className="mb-4 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm ring-1 ring-slate-900/5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Environment</div>
          <div className="mt-1 text-sm text-slate-800">
            <span className="font-semibold">Dataset:</span> {info.dataset}{' '}
            {info.asOf ? (
              <span className="text-slate-500">
                • <span className="font-semibold text-slate-700">As of</span> {info.asOf}
              </span>
            ) : null}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Supply planning workflow prototype: combines inventory, recent sales, supplier lead times, and inbound orders
            to surface reorder and expedite decisions.
          </div>
          {error ? <div className="mt-1 text-xs text-rose-700">Backend not reachable: {error}</div> : null}
        </div>

        {onDataPage ? null : !isLoaded ? (
          <Link
            to="/data"
            className="rounded-md bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Open Data
          </Link>
        ) : (
          <Link
            to="/data"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Change data
          </Link>
        )}
      </div>
    </div>
  )
}
