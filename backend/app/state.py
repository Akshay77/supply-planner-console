from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Optional

from .data_io import Dataset


@dataclass
class AppState:
    dataset: Optional[Dataset] = None
    dataset_name: str = "None"
    loaded_at: Optional[date] = None
    # manual weekly forecast overrides keyed by (sku_id, location_id)
    manual_forecast_overrides_weekly_units: dict[tuple[str, str], float] = field(default_factory=dict)


STATE = AppState()

