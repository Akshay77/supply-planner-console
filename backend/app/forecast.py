from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Optional

from .types import SalesRow


@dataclass(frozen=True)
class ForecastResult:
    weekly_forecast_units: float
    method: str
    weeks_used: int


def weighted_avg_forecast(
    sales: list[SalesRow],
    sku_id: str,
    location_id: str,
    *,
    as_of: date,
    lookback_weeks: int = 8,
    min_weeks: int = 4,
    manual_weekly_override_units: Optional[float] = None,
) -> ForecastResult:
    """
    Simple, explainable forecast:
    - Uses the last 4-8 weeks of weekly sales
    - Slightly higher weights for more recent weeks
    - Optional manual override (weekly units)
    """
    if manual_weekly_override_units is not None and manual_weekly_override_units >= 0:
        return ForecastResult(
            weekly_forecast_units=float(manual_weekly_override_units),
            method="manual_override",
            weeks_used=0,
        )

    rows = [r for r in sales if r.sku_id == sku_id and r.location_id == location_id and r.week_start <= as_of]
    rows.sort(key=lambda r: r.week_start)
    if not rows:
        return ForecastResult(weekly_forecast_units=0.0, method="no_history", weeks_used=0)

    recent = rows[-lookback_weeks:]
    if len(recent) < min_weeks:
        # Still compute; we'll signal weeks_used
        pass

    # Weights: 1..N (recent heavier)
    n = len(recent)
    weights = list(range(1, n + 1))
    denom = sum(weights)
    wavg = sum(w * max(0.0, r.units_sold) for w, r in zip(weights, recent)) / denom if denom else 0.0

    return ForecastResult(weekly_forecast_units=float(wavg), method="weighted_avg", weeks_used=n)

