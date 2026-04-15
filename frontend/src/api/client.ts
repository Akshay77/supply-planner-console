import type {
  DataQualitySignalsResponse,
  ExceptionsResponse,
  ExpediteQueueResponse,
  Kpis,
  SkuDetail,
  SupplierExportResponse,
} from './types'

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://127.0.0.1:8000'

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init)
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `Request failed: ${res.status}`)
  }
  return (await res.json()) as T
}

export const api = {
  health: () => http<{ ok: boolean; dataset: string }>('/api/health'),
  loadSample: () => http<{ dataset_name: string; loaded_at: string }>('/api/load-sample', { method: 'POST' }),
  upload: async (files: {
    suppliers: File
    inventory: File
    sales_history: File
    inbound_pos: File
  }) => {
    const fd = new FormData()
    fd.append('suppliers', files.suppliers)
    fd.append('inventory', files.inventory)
    fd.append('sales_history', files.sales_history)
    fd.append('inbound_pos', files.inbound_pos)
    return http<{ dataset_name: string; loaded_at: string }>('/api/upload', { method: 'POST', body: fd })
  },
  kpis: () => http<Kpis>('/api/kpis'),
  exceptions: (params: {
    location_id?: string
    supplier_id?: string
    risk_status?: string
    sku_q?: string
    exclude_healthy?: boolean
  }) => {
    const qs = new URLSearchParams()
    if (params.location_id) qs.set('location_id', params.location_id)
    if (params.supplier_id) qs.set('supplier_id', params.supplier_id)
    if (params.risk_status) qs.set('risk_status', params.risk_status)
    if (params.sku_q) qs.set('sku_q', params.sku_q)
    if (params.exclude_healthy) qs.set('exclude_healthy', 'true')
    return http<ExceptionsResponse>(`/api/exceptions?${qs.toString()}`)
  },
  skuDetail: (skuId: string, locationId: string) =>
    http<SkuDetail>(`/api/sku-detail?sku_id=${encodeURIComponent(skuId)}&location_id=${encodeURIComponent(locationId)}`),
  setForecastOverride: (skuId: string, locationId: string, manualWeeklyOverrideUnits: number | null) =>
    http<{ ok: boolean }>('/api/forecast-override', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku_id: skuId,
        location_id: locationId,
        manual_weekly_override_units: manualWeeklyOverrideUnits,
      }),
    }),
  expediteQueue: () => http<ExpediteQueueResponse>('/api/expedite-queue'),
  supplierExport: () => http<SupplierExportResponse>('/api/supplier-export'),
  dataQualitySignals: () => http<DataQualitySignalsResponse>('/api/data-quality-signals'),
  supplierExportCsvUrl: () => `${API_BASE}/api/supplier-export.csv`,
}

