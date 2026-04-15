# Supply Planner Console (MVP)

An internal-tool style MVP that simulates a **Supply Planner / Inventory Planner** workflow:

- Review SKU-level inventory across **multiple locations**
- Estimate near-term demand (simple, explainable forecasting)
- Recommend reorder quantities (case pack + MOQ)
- Flag SKUs that may need **expediting**
- Export supplier order recommendations to CSV
- Highlight **missing planning inputs** and **recurring supplier/location issues**

Tech stack:

- **Frontend**: React + TypeScript + Tailwind (Vite)
- **Backend**: FastAPI (Python)
- **Storage**: local CSV sample datasets + in-memory loaded dataset (MVP)

---

## Run locally (exact commands)

If you just want to try it quickly: follow **Backend**, then **Frontend**, then **Load the sample scenario** below.

### 1) Backend (FastAPI)

From repo root:

```bash
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend will run at `http://127.0.0.1:8000`.

### 2) Frontend (React)

In a second terminal:

```bash
cd frontend
npm install
npm run dev -- --port 5173
```

Open `http://localhost:5173`.

### 3) Load the sample scenario

In the UI, go to **Data → Load sample scenario**, then open **Dashboard**.

Sample CSVs are in `data/sample/`.

---

## App screens

- **Dashboard**
  - KPI cards
  - Exception table (filters + drilldown)
  - Data-quality / recurring-issue signals
- **SKU Detail**
  - On hand + inbound
  - Recent weekly demand chart
  - Forecast (weighted average) with **manual override**
  - Reorder point / target stock / recommended order
  - Plain-English risk explanation
- **Expedite Queue**
  - Items projected to stock out before the next inbound or before a new order could arrive
- **Supplier Export**
  - Recommended order lines + **Download CSV**
- **Data**
  - Load sample scenario
  - Upload your own CSVs

---

## Data model (CSV schemas)

### `inventory.csv`

One row per **SKU-location**:

- `sku_id`
- `sku_name`
- `location_id`
- `supplier_id`
- `current_on_hand_units`
- `lead_time_days`
- `safety_stock_days`
- `min_order_qty`
- `case_pack`
- `target_days_of_cover`

### `sales_history.csv`

Weekly demand history:

- `sku_id`
- `location_id`
- `week_start` (ISO date, Monday)
- `units_sold`

### `suppliers.csv`

- `supplier_id`
- `supplier_name`

### `inbound_pos.csv`

Inbound purchase orders:

- `po_id`
- `sku_id`
- `location_id`
- `supplier_id`
- `qty_units`
- `eta_date` (ISO date)

---

## Business logic (how it plans)

### Forecast (simple + explainable)

Default forecast is a **weighted average** of the most recent 4–8 weeks:

- More recent weeks have slightly higher weights (1..N).
- If there’s no history, forecast = 0.
- In the **SKU Detail** page you can set a **manual weekly forecast override**.

Backend logic: `backend/app/forecast.py`

### Replenishment calculations

For each SKU-location:

- **avg daily demand** = weekly forecast / 7
- **demand during lead time** = avg_daily_demand × lead_time_days
- **safety stock** = avg_daily_demand × safety_stock_days
- **reorder point** = demand during lead time + safety stock
- **inbound within lead time** = inbound POs arriving on or before lead-time horizon
- **inventory position** = on hand + inbound within lead time
- **target stock level** = avg_daily_demand × target_days_of_cover
- **reorder qty** = max(0, target_stock_level − inventory_position)
  - Rounded **up** to `case_pack`
  - Respects `min_order_qty`

Backend logic: `backend/app/planning.py`

### Risk classification (planner-friendly)

Statuses:

- **Healthy**
- **Watch**: low days-of-cover vs target (not yet urgent)
- **Order Now**: inventory position below reorder point
- **Expedite**: projected stockout happens before:
  - next inbound PO arrives, or
  - a new replenishment would arrive if ordered now (lead time)
- **Missing Inputs**: key planning inputs are missing (case pack, MOQ, lead time, etc.)

Plain-English “reason” strings are produced in `backend/app/planning.py`.

---

## “Process improvement” touches

- **Missing Inputs** status + per-row flags (e.g., missing case pack / MOQ)
- Dashboard side panel shows **recurring supplier/location exception signals**
  - Helps prioritize master-data cleanup and supplier cadence fixes

Backend signals logic: `backend/app/analytics.py`

---

## Key backend endpoints

- `POST /api/load-sample`
- `POST /api/upload` (multipart files)
- `GET /api/kpis`
- `GET /api/exceptions` (filters: `location_id`, `supplier_id`, `risk_status`, `sku_q`)
- `GET /api/sku-detail?sku_id=...&location_id=...`
- `POST /api/forecast-override`
- `GET /api/expedite-queue`
- `GET /api/supplier-export`
- `GET /api/supplier-export.csv`
- `GET /api/data-quality-signals`

---

## Where to tweak business rules

- **Forecast weights / lookback**: `backend/app/forecast.py`
- **Reorder math (ROP, target stock, case pack, MOQ)**: `backend/app/planning.py`
- **Risk status thresholds + plain-English reasons**: `backend/app/planning.py`
- **Recurring issue signals**: `backend/app/analytics.py`
- **Sample data scenarios (seeded risk buckets)**: `backend/scripts/generate_sample_data.py`

---

## Screenshots

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### SKU detail

![SKU detail](docs/screenshots/sku-detail.png)

### Expedite queue

![Expedite queue](docs/screenshots/expedite-queue.png)

### Supplier export

![Supplier export](docs/screenshots/supplier-export.png)

### Data

![Data](docs/screenshots/data.png)

---

## Quick tour (2–3 minutes)

This section exists because supply planning tools are easiest to understand as a **sequence of planner actions** (not as a pile of screens). If you’re sharing the project with someone who only has a couple minutes, this is a friendly “what to click” path.

1. **Open Dashboard**
   - Start with exceptions (not every SKU): focus on outliers and KPIs (total SKU-locations, at-risk, order-now, expedite).

2. **Filter to Expedite**
   - These rows are projected to stock out before inbound arrives, or before a new order could land given lead time.
   - Click one SKU to drill in.

3. **SKU Detail**
   - Inventory position is on hand plus inbound arriving within lead time.
   - Forecast is intentionally simple and explainable (weighted average of recent weeks).
   - Set a **manual forecast override** (for example, a promo uplift), apply, and watch how:
     - reorder point, target stock, and recommended order update.

4. **Expedite Queue**
   - Treat this like a daily call list: what needs action first, ranked by urgency.

5. **Supplier Export**
   - Consolidate recommended orders and download a CSV for supplier communication.

6. **Process improvement note**
   - The app also flags missing planning inputs and recurring supplier/location patterns, so teams can fix root causes—not just expedite forever.

