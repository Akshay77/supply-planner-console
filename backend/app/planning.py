from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Optional

from .forecast import ForecastResult, weighted_avg_forecast
from .types import InboundPORow, InventoryRow, RiskStatus, SalesRow


def _ceil_to_case_pack(qty: float, case_pack: Optional[float]) -> float:
    if qty <= 0:
        return 0.0
    if case_pack is None or case_pack <= 0:
        return float(qty)
    # ceiling division for floats
    n = int((qty + case_pack - 1e-9) // case_pack)
    if n * case_pack < qty:
        n += 1
    return float(n * case_pack)


@dataclass(frozen=True)
class InboundSummary:
    inbound_total_units: float
    inbound_by_eta: list[tuple[date, float]]
    next_inbound_date: Optional[date]
    next_inbound_units: float
    inbound_within_lead_time_units: float


def summarize_inbound(
    inbound_pos: list[InboundPORow],
    sku_id: str,
    location_id: str,
    *,
    as_of: date,
    lead_time_days: Optional[int],
) -> InboundSummary:
    rows = [r for r in inbound_pos if r.sku_id == sku_id and r.location_id == location_id and r.eta_date >= as_of]
    rows.sort(key=lambda r: r.eta_date)
    by_eta: dict[date, float] = {}
    for r in rows:
        by_eta[r.eta_date] = by_eta.get(r.eta_date, 0.0) + max(0.0, r.qty_units)
    inbound_by_eta = sorted(by_eta.items(), key=lambda x: x[0])
    total = sum(q for _d, q in inbound_by_eta)
    next_date = inbound_by_eta[0][0] if inbound_by_eta else None
    next_qty = inbound_by_eta[0][1] if inbound_by_eta else 0.0

    inbound_within = 0.0
    if lead_time_days is not None and lead_time_days >= 0:
        horizon = as_of + timedelta(days=lead_time_days)
        inbound_within = sum(q for d, q in inbound_by_eta if d <= horizon)

    return InboundSummary(
        inbound_total_units=float(total),
        inbound_by_eta=[(d, float(q)) for d, q in inbound_by_eta],
        next_inbound_date=next_date,
        next_inbound_units=float(next_qty),
        inbound_within_lead_time_units=float(inbound_within),
    )


@dataclass(frozen=True)
class PlanningInputs:
    as_of: date
    manual_weekly_forecast_override_units: Optional[float] = None


@dataclass(frozen=True)
class PlanningResult:
    sku_id: str
    sku_name: str
    location_id: str
    supplier_id: str

    current_on_hand_units: float
    inbound_total_units: float
    inbound_within_lead_time_units: float
    next_inbound_date: Optional[date]
    next_inbound_units: float

    weekly_forecast_units: float
    forecast_method: str
    avg_daily_demand_units: float

    lead_time_days: Optional[int]
    safety_stock_days: Optional[int]
    target_days_of_cover: Optional[int]
    min_order_qty: Optional[float]
    case_pack: Optional[float]

    demand_during_lead_time_units: Optional[float]
    safety_stock_units: Optional[float]
    reorder_point_units: Optional[float]
    inventory_position_units: Optional[float]
    target_stock_level_units: Optional[float]
    recommended_order_qty_units: Optional[float]

    projected_days_of_cover: Optional[float]
    projected_stockout_date: Optional[date]

    risk_status: RiskStatus
    risk_reason: str
    data_quality_flags: list[str]


def _compute_stockout_date(as_of: date, on_hand: float, inbound_by_eta: list[tuple[date, float]], avg_daily: float) -> Optional[date]:
    if avg_daily <= 0:
        return None
    remaining = max(0.0, on_hand)
    cursor = as_of
    # simulate day-by-day at a coarse level; good enough for an MVP
    inbound_iter = list(inbound_by_eta)
    i = 0
    for day in range(0, 365):  # cap at 1 year
        # add any inbound arriving today
        while i < len(inbound_iter) and inbound_iter[i][0] <= cursor:
            remaining += inbound_iter[i][1]
            i += 1
        remaining -= avg_daily
        if remaining <= 0:
            return cursor
        cursor = cursor + timedelta(days=1)
    return None


def plan_sku_location(
    inv: InventoryRow,
    sales: list[SalesRow],
    inbound_pos: list[InboundPORow],
    inputs: PlanningInputs,
) -> PlanningResult:
    flags: list[str] = []
    as_of = inputs.as_of

    if not inv.lead_time_days:
        flags.append("Missing lead time")
    if not inv.safety_stock_days and inv.safety_stock_days != 0:
        flags.append("Missing safety stock days")
    if not inv.target_days_of_cover:
        flags.append("Missing target days of cover")
    if inv.case_pack is None or inv.case_pack <= 0:
        flags.append("Missing case pack")
    if inv.min_order_qty is None or inv.min_order_qty <= 0:
        flags.append("Missing min order qty")

    fc: ForecastResult = weighted_avg_forecast(
        sales,
        inv.sku_id,
        inv.location_id,
        as_of=as_of,
        lookback_weeks=8,
        min_weeks=4,
        manual_weekly_override_units=inputs.manual_weekly_forecast_override_units,
    )

    weekly = max(0.0, fc.weekly_forecast_units)
    avg_daily = weekly / 7.0

    inbound = summarize_inbound(inbound_pos, inv.sku_id, inv.location_id, as_of=as_of, lead_time_days=inv.lead_time_days)
    stockout_date = _compute_stockout_date(as_of, inv.current_on_hand_units, inbound.inbound_by_eta, avg_daily)

    demand_lt = None
    safety_units = None
    reorder_point = None
    inv_position = None
    target_stock = None
    rec_order = None
    doc = None

    if avg_daily > 0:
        doc = inv.current_on_hand_units / avg_daily if avg_daily else None

    if inv.lead_time_days is not None and inv.safety_stock_days is not None:
        demand_lt = avg_daily * inv.lead_time_days
        safety_units = avg_daily * inv.safety_stock_days
        reorder_point = demand_lt + safety_units

    if reorder_point is not None:
        inv_position = inv.current_on_hand_units + inbound.inbound_within_lead_time_units

    if inv.target_days_of_cover is not None:
        target_stock = avg_daily * inv.target_days_of_cover

    if target_stock is not None and inv_position is not None:
        raw = max(0.0, target_stock - inv_position)
        # round up and respect MOQ
        rounded = _ceil_to_case_pack(raw, inv.case_pack)
        if inv.min_order_qty is not None and inv.min_order_qty > 0 and 0 < rounded < inv.min_order_qty:
            rounded = float(inv.min_order_qty)
        rec_order = float(rounded)

    # Risk classification (simple rules with plain-English reasons)
    status: RiskStatus = "Healthy"
    reason = "Healthy coverage for current lead time and target stock window."

    if flags:
        status = "Missing Inputs"
        reason = "Missing key planning inputs; review data before trusting recommendations."
    else:
        # Order Now if below reorder point
        if inv_position is not None and reorder_point is not None and inv_position < reorder_point:
            status = "Order Now"
            days_to_rp = (inv_position - reorder_point) / avg_daily if avg_daily > 0 else None
            if days_to_rp is not None:
                reason = f"Inventory position is below reorder point (short by {abs(inv_position - reorder_point):.0f} units)."
            else:
                reason = "Inventory position is below reorder point."

        # Watch if low days of cover
        if status == "Healthy" and doc is not None and inv.target_days_of_cover is not None:
            if doc < min(10, inv.target_days_of_cover * 0.5):
                status = "Watch"
                reason = f"Low days of cover ({doc:.1f} days) versus target ({inv.target_days_of_cover} days)."

        # Expedite if stockout before next inbound OR before a new order could arrive
        if avg_daily > 0 and stockout_date is not None:
            next_inbound = inbound.next_inbound_date
            lead_arrival = as_of + timedelta(days=inv.lead_time_days or 0)
            if next_inbound is None:
                if stockout_date <= lead_arrival:
                    status = "Expedite"
                    reason = "No inbound inventory and estimated stockout before supplier lead time."
            else:
                if stockout_date < next_inbound:
                    status = "Expedite"
                    reason = "Projected to stock out before the next inbound PO arrives."
                elif stockout_date <= lead_arrival:
                    status = "Expedite"
                    reason = "Projected to stock out before a new replenishment would arrive if ordered now."
                elif status in ("Watch", "Order Now"):
                    reason = "Low inventory, but inbound PO is expected before stockout."

    return PlanningResult(
        sku_id=inv.sku_id,
        sku_name=inv.sku_name,
        location_id=inv.location_id,
        supplier_id=inv.supplier_id,
        current_on_hand_units=float(inv.current_on_hand_units),
        inbound_total_units=float(inbound.inbound_total_units),
        inbound_within_lead_time_units=float(inbound.inbound_within_lead_time_units),
        next_inbound_date=inbound.next_inbound_date,
        next_inbound_units=float(inbound.next_inbound_units),
        weekly_forecast_units=float(weekly),
        forecast_method=fc.method,
        avg_daily_demand_units=float(avg_daily),
        lead_time_days=inv.lead_time_days,
        safety_stock_days=inv.safety_stock_days,
        target_days_of_cover=inv.target_days_of_cover,
        min_order_qty=inv.min_order_qty,
        case_pack=inv.case_pack,
        demand_during_lead_time_units=float(demand_lt) if demand_lt is not None else None,
        safety_stock_units=float(safety_units) if safety_units is not None else None,
        reorder_point_units=float(reorder_point) if reorder_point is not None else None,
        inventory_position_units=float(inv_position) if inv_position is not None else None,
        target_stock_level_units=float(target_stock) if target_stock is not None else None,
        recommended_order_qty_units=float(rec_order) if rec_order is not None else None,
        projected_days_of_cover=float(doc) if doc is not None else None,
        projected_stockout_date=stockout_date,
        risk_status=status,
        risk_reason=reason,
        data_quality_flags=flags,
    )

