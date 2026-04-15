from __future__ import annotations

from datetime import date
from typing import Optional

from pydantic import BaseModel, Field

from .types import RiskStatus


class KpisResponse(BaseModel):
    as_of: str
    total_sku_locations: int
    at_risk_sku_locations: int
    order_now_sku_locations: int
    expedite_sku_locations: int
    watch_sku_locations: int
    missing_inputs_sku_locations: int


class ExceptionRow(BaseModel):
    sku_id: str
    sku_name: str
    location_id: str
    supplier_id: str
    risk_status: RiskStatus
    risk_reason: str

    current_on_hand_units: float
    inbound_total_units: float
    next_inbound_date: Optional[date] = None

    weekly_forecast_units: float
    avg_daily_demand_units: float
    projected_days_of_cover: Optional[float] = None
    projected_stockout_date: Optional[date] = None

    recommended_order_qty_units: Optional[float] = None
    data_quality_flags: list[str] = Field(default_factory=list)


class ExceptionsResponse(BaseModel):
    as_of: str
    rows: list[ExceptionRow]


class DemandPoint(BaseModel):
    week_start: date
    units_sold: float


class SkuDetailResponse(BaseModel):
    as_of: str

    sku_id: str
    sku_name: str
    location_id: str
    supplier_id: str

    risk_status: RiskStatus
    risk_reason: str
    data_quality_flags: list[str]

    current_on_hand_units: float
    inbound_total_units: float
    inbound_within_lead_time_units: float
    next_inbound_date: Optional[date] = None
    next_inbound_units: float

    weekly_forecast_units: float
    forecast_method: str
    manual_weekly_override_units: Optional[float] = None
    avg_daily_demand_units: float

    lead_time_days: Optional[int] = None
    safety_stock_days: Optional[int] = None
    target_days_of_cover: Optional[int] = None
    min_order_qty: Optional[float] = None
    case_pack: Optional[float] = None

    reorder_point_units: Optional[float] = None
    inventory_position_units: Optional[float] = None
    target_stock_level_units: Optional[float] = None
    recommended_order_qty_units: Optional[float] = None

    projected_days_of_cover: Optional[float] = None
    projected_stockout_date: Optional[date] = None

    recent_sales: list[DemandPoint]


class ExpediteRow(BaseModel):
    sku_id: str
    sku_name: str
    location_id: str
    supplier_id: str
    projected_stockout_date: Optional[date] = None
    next_inbound_date: Optional[date] = None
    days_until_stockout: Optional[int] = None
    days_gap_to_next_inbound: Optional[int] = None
    recommended_action: str
    risk_reason: str


class ExpediteQueueResponse(BaseModel):
    as_of: str
    rows: list[ExpediteRow]


class SupplierOrderRow(BaseModel):
    supplier_id: str
    supplier_name: str
    sku_id: str
    sku_name: str
    location_id: str
    recommended_order_qty_units: float
    case_pack: Optional[float] = None
    min_order_qty: Optional[float] = None
    risk_status: RiskStatus
    risk_reason: str


class SupplierExportResponse(BaseModel):
    as_of: str
    rows: list[SupplierOrderRow]


class LoadSampleResponse(BaseModel):
    dataset_name: str
    loaded_at: str


class DataQualitySignalsResponse(BaseModel):
    signals: list[dict]


class SetForecastOverrideRequest(BaseModel):
    sku_id: str
    location_id: str
    manual_weekly_override_units: Optional[float] = Field(default=None, ge=0)

