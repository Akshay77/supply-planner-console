export type RiskStatus =
  | 'Healthy'
  | 'Watch'
  | 'Order Now'
  | 'Expedite'
  | 'Missing Inputs'

export type Kpis = {
  as_of: string
  total_sku_locations: number
  at_risk_sku_locations: number
  order_now_sku_locations: number
  expedite_sku_locations: number
  watch_sku_locations: number
  missing_inputs_sku_locations: number
}

export type ExceptionRow = {
  sku_id: string
  sku_name: string
  location_id: string
  supplier_id: string
  risk_status: RiskStatus
  risk_reason: string
  current_on_hand_units: number
  inbound_total_units: number
  next_inbound_date: string | null
  weekly_forecast_units: number
  avg_daily_demand_units: number
  projected_days_of_cover: number | null
  projected_stockout_date: string | null
  recommended_order_qty_units: number | null
  data_quality_flags: string[]
}

export type ExceptionsResponse = {
  as_of: string
  rows: ExceptionRow[]
}

export type DemandPoint = {
  week_start: string
  units_sold: number
}

export type SkuDetail = {
  as_of: string
  sku_id: string
  sku_name: string
  location_id: string
  supplier_id: string
  risk_status: RiskStatus
  risk_reason: string
  data_quality_flags: string[]

  current_on_hand_units: number
  inbound_total_units: number
  inbound_within_lead_time_units: number
  next_inbound_date: string | null
  next_inbound_units: number

  weekly_forecast_units: number
  forecast_method: string
  manual_weekly_override_units: number | null
  avg_daily_demand_units: number

  lead_time_days: number | null
  safety_stock_days: number | null
  target_days_of_cover: number | null
  min_order_qty: number | null
  case_pack: number | null

  reorder_point_units: number | null
  inventory_position_units: number | null
  target_stock_level_units: number | null
  recommended_order_qty_units: number | null

  projected_days_of_cover: number | null
  projected_stockout_date: string | null
  recent_sales: DemandPoint[]
}

export type ExpediteRow = {
  sku_id: string
  sku_name: string
  location_id: string
  supplier_id: string
  projected_stockout_date: string | null
  next_inbound_date: string | null
  days_until_stockout: number | null
  days_gap_to_next_inbound: number | null
  recommended_action: string
  risk_reason: string
}

export type ExpediteQueueResponse = {
  as_of: string
  rows: ExpediteRow[]
}

export type SupplierOrderRow = {
  supplier_id: string
  supplier_name: string
  sku_id: string
  sku_name: string
  location_id: string
  recommended_order_qty_units: number
  case_pack: number | null
  min_order_qty: number | null
  risk_status: RiskStatus
  risk_reason: string
}

export type SupplierExportResponse = {
  as_of: string
  rows: SupplierOrderRow[]
}

export type DataQualitySignalsResponse = {
  signals: Array<{
    supplier_id: string
    location_id: string
    expedite_count: number
    order_now_count: number
    missing_inputs_count: number
    note: string
  }>
}

