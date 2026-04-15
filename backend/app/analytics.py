from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date
from typing import Optional

from .data_io import Dataset
from .planning import PlanningInputs, PlanningResult, plan_sku_location


@dataclass(frozen=True)
class PlannerView:
    as_of: date
    results: list[PlanningResult]


def compute_planner_view(
    ds: Dataset,
    *,
    as_of: date,
    manual_overrides: Optional[dict[tuple[str, str], float]] = None,
) -> PlannerView:
    manual_overrides = manual_overrides or {}
    out: list[PlanningResult] = []
    for inv in ds.inventory:
        override = manual_overrides.get((inv.sku_id, inv.location_id))
        out.append(plan_sku_location(inv, ds.sales_history, ds.inbound_pos, PlanningInputs(as_of=as_of, manual_weekly_forecast_override_units=override)))
    return PlannerView(as_of=as_of, results=out)


def summarize_kpis(view: PlannerView) -> dict:
    statuses = [r.risk_status for r in view.results]
    c = Counter(statuses)
    total = len(view.results)
    return {
        "as_of": view.as_of.isoformat(),
        "total_sku_locations": total,
        "at_risk_sku_locations": int(total - c.get("Healthy", 0)),
        "order_now_sku_locations": int(c.get("Order Now", 0)),
        "expedite_sku_locations": int(c.get("Expedite", 0)),
        "watch_sku_locations": int(c.get("Watch", 0)),
        "missing_inputs_sku_locations": int(c.get("Missing Inputs", 0)),
    }


def recurring_issue_signals(view: PlannerView) -> dict:
    """
    "Process improvement" touch:
    - supplier/location combos with repeated Expedite / Missing Inputs
    """
    buckets = defaultdict(list)
    for r in view.results:
        key = (r.supplier_id, r.location_id)
        buckets[key].append(r.risk_status)

    signals = []
    for (supplier_id, location_id), statuses in buckets.items():
        c = Counter(statuses)
        expedite = c.get("Expedite", 0)
        missing = c.get("Missing Inputs", 0)
        order_now = c.get("Order Now", 0)
        if expedite >= 3 or missing >= 3 or (expedite + order_now) >= 6:
            signals.append(
                {
                    "supplier_id": supplier_id,
                    "location_id": location_id,
                    "expedite_count": expedite,
                    "order_now_count": order_now,
                    "missing_inputs_count": missing,
                    "note": "Recurring exceptions for this supplier/location; review lead times, MOQ/case pack, and PO cadence.",
                }
            )
    signals.sort(key=lambda s: (s["expedite_count"], s["missing_inputs_count"], s["order_now_count"]), reverse=True)
    return {"signals": signals[:10]}

