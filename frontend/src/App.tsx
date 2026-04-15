import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { DataPage } from './pages/DataPage'
import { ExpediteQueuePage } from './pages/ExpediteQueuePage'
import { SkuDetailPage } from './pages/SkuDetailPage'
import { SupplierExportPage } from './pages/SupplierExportPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/expedite" element={<ExpediteQueuePage />} />
          <Route path="/supplier-export" element={<SupplierExportPage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/sku/:skuId/:locationId" element={<SkuDetailPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
