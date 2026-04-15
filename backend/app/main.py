from __future__ import annotations

import io
from datetime import date
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, UploadFile, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from .analytics import compute_planner_view, recurring_issue_signals, summarize_kpis
from .api_models import (
    DataQualitySignalsResponse,
    ExceptionsResponse,
    ExpediteQueueResponse,
    KpisResponse,
    LoadSampleResponse,
    SetForecastOverrideRequest,
    SkuDetailResponse,
    SupplierExportResponse,
)
from .config import get_paths
from .data_io import DataValidationError, load_dataset_from_dir
from .state import STATE
from .types import RiskStatus


app = FastAPI(title="Supply Planner Console API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _require_dataset():
    if STATE.dataset is None:
        raise HTTPException(status_code=400, detail="No dataset loaded. Load sample data or upload CSVs.")
    return STATE.dataset


@app.get("/api/health")
def health():
    return {"ok": True, "dataset": STATE.dataset_name}


@app.post("/api/load-sample", response_model=LoadSampleResponse)
def load_sample():
    paths = get_paths()
    try:
        STATE.dataset = load_dataset_from_dir(paths.sample_data_dir)
    except DataValidationError as e:
        raise HTTPException(status_code=400, detail=str(e))
    STATE.dataset_name = "sample"
    STATE.loaded_at = date.today()
    STATE.manual_forecast_overrides_weekly_units.clear()
    return LoadSampleResponse(dataset_name=STATE.dataset_name, loaded_at=STATE.loaded_at.isoformat())


@app.post("/api/upload")
async def upload_csvs(
    suppliers: UploadFile = File(...),
    inventory: UploadFile = File(...),
    sales_history: UploadFile = File(...),
    inbound_pos: UploadFile = File(...),
):
    """
    Simple upload: store files to a temp folder in workspace and load them.
    (No auth; MVP workflow for quick demos.)
    """
    base = Path(__file__).resolve().parents[2] / "data" / "uploads"
    base.mkdir(parents=True, exist_ok=True)
    upload_dir = base / f"upload_{date.today().isoformat()}"
    upload_dir.mkdir(parents=True, exist_ok=True)

    def _save(file: UploadFile, out_path: Path) -> None:
        content = file.file.read()
        out_path.write_bytes(content)

    _save(suppliers, upload_dir / "suppliers.csv")
    _save(inventory, upload_dir / "inventory.csv")
    _save(sales_history, upload_dir / "sales_history.csv")
    _save(inbound_pos, upload_dir / "inbound_pos.csv")

    try:
        STATE.dataset = load_dataset_from_dir(upload_dir)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Upload failed: {e}")
    STATE.dataset_name = upload_dir.name
    STATE.loaded_at = date.today()
    STATE.manual_forecast_overrides_weekly_units.clear()
    return {"dataset_name": STATE.dataset_name, "loaded_at": STATE.loaded_at.isoformat()}


@app.get("/api/kpis", response_model=KpisResponse)
def kpis(as_of: Optional[date] = None):
    ds = _require_dataset()
    view = compute_planner_view(ds, as_of=as_of or date.today(), manual_overrides=STATE.manual_forecast_overrides_weekly_units)
    return KpisResponse(**summarize_kpis(view))


@app.get("/api/exceptions", response_model=ExceptionsResponse)
def exceptions(
    location_id: Optional[str] = None,
    supplier_id: Optional[str] = None,
    risk_status: Optional[RiskStatus] = None,
    sku_q: Optional[str] = None,
    exclude_healthy: bool = Query(default=False),
    as_of: Optional[date] = None,
):
    ds = _require_dataset()
    view = compute_planner_view(ds, as_of=as_of or date.today(), manual_overrides=STATE.manual_forecast_overrides_weekly_units)

    rows = view.results
    if location_id:
        rows = [r for r in rows if r.location_id == location_id]
    if supplier_id:
        rows = [r for r in rows if r.supplier_id == supplier_id]
    if risk_status:
        rows = [r for r in rows if r.risk_status == risk_status]
    if exclude_healthy:
        rows = [r for r in rows if r.risk_status != "Healthy"]
    if sku_q:
        q = sku_q.strip().lower()
        rows = [r for r in rows if q in r.sku_id.lower() or q in r.sku_name.lower()]

    # Put the actionable items on top
    priority = {"Expedite": 0, "Order Now": 1, "Watch": 2, "Missing Inputs": 3, "Healthy": 4}
    rows.sort(
        key=lambda r: (
            priority.get(r.risk_status, 99),
            r.projected_stockout_date or date.max,
            -(r.weekly_forecast_units or 0),
        )
    )

    return ExceptionsResponse(
        as_of=view.as_of.isoformat(),
        rows=[
            {
                "sku_id": r.sku_id,
                "sku_name": r.sku_name,
                "location_id": r.location_id,
                "supplier_id": r.supplier_id,
                "risk_status": r.risk_status,
                "risk_reason": r.risk_reason,
                "current_on_hand_units": r.current_on_hand_units,
                "inbound_total_units": r.inbound_total_units,
                "next_inbound_date": r.next_inbound_date,
                "weekly_forecast_units": r.weekly_forecast_units,
                "avg_daily_demand_units": r.avg_daily_demand_units,
                "projected_days_of_cover": r.projected_days_of_cover,
                "projected_stockout_date": r.projected_stockout_date,
                "recommended_order_qty_units": r.recommended_order_qty_units,
                "data_quality_flags": r.data_quality_flags,
            }
            for r in rows
        ],
    )


@app.get("/api/sku-detail", response_model=SkuDetailResponse)
def sku_detail(sku_id: str, location_id: str, as_of: Optional[date] = None):
    ds = _require_dataset()
    as_of_d = as_of or date.today()

    inv = next((r for r in ds.inventory if r.sku_id == sku_id and r.location_id == location_id), None)
    if inv is None:
        raise HTTPException(status_code=404, detail="SKU/location not found")

    override = STATE.manual_forecast_overrides_weekly_units.get((sku_id, location_id))
    res = compute_planner_view(ds, as_of=as_of_d, manual_overrides=STATE.manual_forecast_overrides_weekly_units).results
    pr = next(r for r in res if r.sku_id == sku_id and r.location_id == location_id)

    # last 12 weeks of sales points for charting (we only have 8 in sample)
    sales_points = [s for s in ds.sales_history if s.sku_id == sku_id and s.location_id == location_id and s.week_start <= as_of_d]
    sales_points.sort(key=lambda s: s.week_start)
    sales_points = sales_points[-12:]

    return SkuDetailResponse(
        as_of=as_of_d.isoformat(),
        sku_id=pr.sku_id,
        sku_name=pr.sku_name,
        location_id=pr.location_id,
        supplier_id=pr.supplier_id,
        risk_status=pr.risk_status,
        risk_reason=pr.risk_reason,
        data_quality_flags=pr.data_quality_flags,
        current_on_hand_units=pr.current_on_hand_units,
        inbound_total_units=pr.inbound_total_units,
        inbound_within_lead_time_units=pr.inbound_within_lead_time_units,
        next_inbound_date=pr.next_inbound_date,
        next_inbound_units=pr.next_inbound_units,
        weekly_forecast_units=pr.weekly_forecast_units,
        forecast_method=pr.forecast_method,
        manual_weekly_override_units=override,
        avg_daily_demand_units=pr.avg_daily_demand_units,
        lead_time_days=pr.lead_time_days,
        safety_stock_days=pr.safety_stock_days,
        target_days_of_cover=pr.target_days_of_cover,
        min_order_qty=pr.min_order_qty,
        case_pack=pr.case_pack,
        reorder_point_units=pr.reorder_point_units,
        inventory_position_units=pr.inventory_position_units,
        target_stock_level_units=pr.target_stock_level_units,
        recommended_order_qty_units=pr.recommended_order_qty_units,
        projected_days_of_cover=pr.projected_days_of_cover,
        projected_stockout_date=pr.projected_stockout_date,
        recent_sales=[{"week_start": s.week_start, "units_sold": s.units_sold} for s in sales_points],
    )


@app.post("/api/forecast-override")
def set_forecast_override(req: SetForecastOverrideRequest):
    _require_dataset()
    key = (req.sku_id, req.location_id)
    if req.manual_weekly_override_units is None:
        STATE.manual_forecast_overrides_weekly_units.pop(key, None)
    else:
        STATE.manual_forecast_overrides_weekly_units[key] = float(req.manual_weekly_override_units)
    return {"ok": True}


@app.get("/api/expedite-queue", response_model=ExpediteQueueResponse)
def expedite_queue(as_of: Optional[date] = None):
    ds = _require_dataset()
    view = compute_planner_view(ds, as_of=as_of or date.today(), manual_overrides=STATE.manual_forecast_overrides_weekly_units)
    rows = [r for r in view.results if r.risk_status == "Expedite"]

    def action_for(r):
        if r.next_inbound_date is None:
            return "Call supplier for earliest ship date; consider emergency transfer."
        return "Expedite inbound PO or place hot order; confirm ETA and carrier."

    rows.sort(key=lambda r: (r.projected_stockout_date or date.max, r.next_inbound_date or date.max))
    as_of_d = view.as_of
    return ExpediteQueueResponse(
        as_of=view.as_of.isoformat(),
        rows=[
            {
                "sku_id": r.sku_id,
                "sku_name": r.sku_name,
                "location_id": r.location_id,
                "supplier_id": r.supplier_id,
                "projected_stockout_date": r.projected_stockout_date,
                "next_inbound_date": r.next_inbound_date,
                "days_until_stockout": None if r.projected_stockout_date is None else (r.projected_stockout_date - as_of_d).days,
                "days_gap_to_next_inbound": None
                if (r.projected_stockout_date is None or r.next_inbound_date is None)
                else (r.next_inbound_date - r.projected_stockout_date).days,
                "recommended_action": action_for(r),
                "risk_reason": r.risk_reason,
            }
            for r in rows
        ],
    )


@app.get("/api/supplier-export", response_model=SupplierExportResponse)
def supplier_export(as_of: Optional[date] = None):
    ds = _require_dataset()
    view = compute_planner_view(ds, as_of=as_of or date.today(), manual_overrides=STATE.manual_forecast_overrides_weekly_units)

    supplier_names = {s.supplier_id: s.supplier_name for s in ds.suppliers}
    rows = []
    for r in view.results:
        if r.recommended_order_qty_units and r.recommended_order_qty_units > 0:
            rows.append(
                {
                    "supplier_id": r.supplier_id,
                    "supplier_name": supplier_names.get(r.supplier_id, r.supplier_id),
                    "sku_id": r.sku_id,
                    "sku_name": r.sku_name,
                    "location_id": r.location_id,
                    "recommended_order_qty_units": r.recommended_order_qty_units,
                    "case_pack": r.case_pack,
                    "min_order_qty": r.min_order_qty,
                    "risk_status": r.risk_status,
                    "risk_reason": r.risk_reason,
                }
            )

    # Sort: supplier then urgency then qty
    priority = {"Expedite": 0, "Order Now": 1, "Watch": 2, "Missing Inputs": 3, "Healthy": 4}
    rows.sort(key=lambda r: (r["supplier_id"], priority.get(r["risk_status"], 99), -r["recommended_order_qty_units"]))
    return SupplierExportResponse(as_of=view.as_of.isoformat(), rows=rows)


@app.get("/api/supplier-export.csv")
def supplier_export_csv(as_of: Optional[date] = None):
    # Return CSV for quick download
    res: SupplierExportResponse = supplier_export(as_of=as_of)  # type: ignore
    buf = io.StringIO()
    cols = [
        "supplier_id",
        "supplier_name",
        "sku_id",
        "sku_name",
        "location_id",
        "recommended_order_qty_units",
        "case_pack",
        "min_order_qty",
        "risk_status",
        "risk_reason",
    ]
    buf.write(",".join(cols) + "\n")
    for r in res.rows:
        # basic CSV escaping for commas/quotes
        def esc(v):
            s = "" if v is None else str(v)
            if "," in s or '"' in s or "\n" in s:
                s = '"' + s.replace('"', '""') + '"'
            return s

        buf.write(",".join(esc(getattr(r, c)) for c in cols) + "\n")

    return Response(content=buf.getvalue(), media_type="text/csv")


@app.get("/api/data-quality-signals", response_model=DataQualitySignalsResponse)
def data_quality_signals(as_of: Optional[date] = None):
    ds = _require_dataset()
    view = compute_planner_view(ds, as_of=as_of or date.today(), manual_overrides=STATE.manual_forecast_overrides_weekly_units)
    return DataQualitySignalsResponse(**recurring_issue_signals(view))

