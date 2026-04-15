from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Literal, Optional

RiskStatus = Literal["Healthy", "Watch", "Order Now", "Expedite", "Missing Inputs"]


@dataclass(frozen=True)
class Supplier:
    supplier_id: str
    supplier_name: str


@dataclass(frozen=True)
class InventoryRow:
    sku_id: str
    sku_name: str
    location_id: str
    supplier_id: str
    current_on_hand_units: float
    lead_time_days: Optional[int]
    safety_stock_days: Optional[int]
    min_order_qty: Optional[float]
    case_pack: Optional[float]
    target_days_of_cover: Optional[int]


@dataclass(frozen=True)
class SalesRow:
    sku_id: str
    location_id: str
    week_start: date
    units_sold: float


@dataclass(frozen=True)
class InboundPORow:
    po_id: str
    sku_id: str
    location_id: str
    supplier_id: str
    qty_units: float
    eta_date: date
