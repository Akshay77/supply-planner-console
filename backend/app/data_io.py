from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Iterable, Optional

from .types import InboundPORow, InventoryRow, SalesRow, Supplier


@dataclass(frozen=True)
class Dataset:
    suppliers: list[Supplier]
    inventory: list[InventoryRow]
    sales_history: list[SalesRow]
    inbound_pos: list[InboundPORow]


class DataValidationError(Exception):
    pass


def _parse_int(value: str) -> Optional[int]:
    v = (value or "").strip()
    if v == "":
        return None
    return int(float(v))


def _parse_float(value: str) -> Optional[float]:
    v = (value or "").strip()
    if v == "":
        return None
    return float(v)


def _parse_date(value: str) -> date:
    v = (value or "").strip()
    if v == "":
        raise ValueError("missing date")
    return date.fromisoformat(v)


def _read_csv(path: Path) -> Iterable[dict[str, str]]:
    with path.open("r", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            yield {k: (v or "").strip() for k, v in row.items()}


def load_suppliers(path: Path) -> list[Supplier]:
    out: list[Supplier] = []
    for row in _read_csv(path):
        if not row.get("supplier_id"):
            continue
        out.append(Supplier(supplier_id=row["supplier_id"], supplier_name=row.get("supplier_name") or row["supplier_id"]))
    return out


def load_inventory(path: Path) -> list[InventoryRow]:
    out: list[InventoryRow] = []
    for row in _read_csv(path):
        out.append(
            InventoryRow(
                sku_id=row["sku_id"],
                sku_name=row.get("sku_name") or row["sku_id"],
                location_id=row["location_id"],
                supplier_id=row["supplier_id"],
                current_on_hand_units=float(row.get("current_on_hand_units") or 0),
                lead_time_days=_parse_int(row.get("lead_time_days", "")),
                safety_stock_days=_parse_int(row.get("safety_stock_days", "")),
                min_order_qty=_parse_float(row.get("min_order_qty", "")),
                case_pack=_parse_float(row.get("case_pack", "")),
                target_days_of_cover=_parse_int(row.get("target_days_of_cover", "")),
            )
        )
    return out


def load_sales_history(path: Path) -> list[SalesRow]:
    out: list[SalesRow] = []
    for row in _read_csv(path):
        out.append(
            SalesRow(
                sku_id=row["sku_id"],
                location_id=row["location_id"],
                week_start=_parse_date(row["week_start"]),
                units_sold=float(row.get("units_sold") or 0),
            )
        )
    return out


def load_inbound_pos(path: Path) -> list[InboundPORow]:
    out: list[InboundPORow] = []
    for row in _read_csv(path):
        out.append(
            InboundPORow(
                po_id=row.get("po_id") or "",
                sku_id=row["sku_id"],
                location_id=row["location_id"],
                supplier_id=row["supplier_id"],
                qty_units=float(row.get("qty_units") or 0),
                eta_date=_parse_date(row["eta_date"]),
            )
        )
    return out


def load_dataset_from_dir(dir_path: Path) -> Dataset:
    suppliers_path = dir_path / "suppliers.csv"
    inventory_path = dir_path / "inventory.csv"
    sales_path = dir_path / "sales_history.csv"
    inbound_path = dir_path / "inbound_pos.csv"

    missing = [p.name for p in [suppliers_path, inventory_path, sales_path, inbound_path] if not p.exists()]
    if missing:
        raise DataValidationError(f"Missing required CSVs: {', '.join(missing)} in {dir_path}")

    ds = Dataset(
        suppliers=load_suppliers(suppliers_path),
        inventory=load_inventory(inventory_path),
        sales_history=load_sales_history(sales_path),
        inbound_pos=load_inbound_pos(inbound_path),
    )
    return ds

