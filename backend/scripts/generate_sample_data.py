from __future__ import annotations

import csv
import random
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path


@dataclass(frozen=True)
class Sku:
    sku_id: str
    sku_name: str
    supplier_id: str


ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "data" / "sample"


def monday_of_week(d: date) -> date:
    return d - timedelta(days=d.weekday())


def round_up_to_multiple(qty: float, multiple: float) -> float:
    if multiple <= 0:
        return qty
    return ((qty + multiple - 1e-9) // multiple + 1) * multiple if qty % multiple != 0 else qty


def main(seed: int = 42) -> None:
    random.seed(seed)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    suppliers = [
        ("SUP-A", "Supplier A"),
        ("SUP-B", "Supplier B"),
        ("SUP-C", "Supplier C"),
        ("SUP-D", "Supplier D"),
        ("SUP-E", "Supplier E"),
    ]
    locations = [
        ("LOC-NORTH", "North DC"),
        ("LOC-CENTRAL", "Central DC"),
        ("LOC-SOUTH", "South DC"),
    ]

    sku_names = [
        "Cola 12oz 24pk",
        "Cola Zero 12oz 24pk",
        "Sparkling Water Lime 8pk",
        "Sparkling Water Grapefruit 8pk",
        "Sparkling Water Plain 12pk",
        "Energy Drink Zero 16oz",
        "Energy Drink Citrus 16oz",
        "Iced Tea Lemon 16oz 12pk",
        "Iced Tea Peach 16oz 12pk",
        "Sports Drink Orange 20oz 12pk",
        "Sports Drink Berry 20oz 12pk",
        "Root Beer 12oz 24pk",
        "Ginger Ale 12oz 24pk",
        "Tonic Water 10oz 6pk",
        "Seltzer Variety Pack 12pk",
        "IPA Variety Pack 12pk",
        "Pilsner 12oz 24pk",
        "Light Lager 12oz 24pk",
        "Amber Ale 12oz 12pk",
        "Stout 12oz 12pk",
        "Cold Brew Coffee 11oz 12pk",
        "Kombucha Ginger 16oz 6pk",
        "Kombucha Berry 16oz 6pk",
        "Lemonade 12oz 12pk",
        "Orange Soda 12oz 24pk",
        "Grape Soda 12oz 24pk",
        "Flavored Water Mango 16oz 12pk",
        "Flavored Water Berry 16oz 12pk",
        "Still Water 16.9oz 24pk",
        "Coconut Water 11oz 12pk",
        "Protein Shake Vanilla 12pk",
        "Protein Shake Chocolate 12pk",
        "Mixer Soda Water 1L 12pk",
        "Mixer Ginger Beer 4pk",
        "Seasonal Cider 12oz 12pk",
    ]

    skus: list[Sku] = []
    for i, name in enumerate(sku_names, start=1):
        supplier_id, _ = random.choice(suppliers)
        skus.append(Sku(sku_id=f"SKU-{i:03d}", sku_name=name, supplier_id=supplier_id))

    # Planning inputs (some intentionally missing for data-quality warnings)
    def random_case_pack() -> int | None:
        # Intentionally leave some case packs missing
        if random.random() < 0.06:
            return None
        return random.choice([6, 8, 12, 24])

    def random_min_order(case_pack: int | None) -> int | None:
        if random.random() < 0.06:
            return None
        if case_pack in (None, 0):
            return random.choice([60, 120, 240])
        return random.choice([case_pack * 5, case_pack * 10, case_pack * 20])

    def random_lead_time() -> int | None:
        if random.random() < 0.04:
            return None
        return random.choice([7, 10, 14, 21, 28])

    def random_safety_days() -> int | None:
        if random.random() < 0.05:
            return None
        return random.choice([3, 5, 7, 10])

    def target_doc() -> int:
        return random.choice([14, 21, 28])

    today = date.today()
    current_monday = monday_of_week(today)
    weeks = [current_monday - timedelta(days=7 * i) for i in range(1, 9)]  # last 8 full weeks
    weeks = list(reversed(weeks))

    # Scenario-driven seeding:
    # Make statuses believable and explainable via lead time, demand, inbound timing, MOQ/case pack.
    scenario_by_sku: dict[str, str] = {}
    pool = [s.sku_id for s in skus]
    random.shuffle(pool)
    for sku_id in pool[:8]:
        scenario_by_sku[sku_id] = "expedite_no_inbound_long_lead"
    for sku_id in pool[8:14]:
        scenario_by_sku[sku_id] = "expedite_inbound_late"
    for sku_id in pool[14:22]:
        scenario_by_sku[sku_id] = "order_now_below_rop"
    for sku_id in pool[22:28]:
        scenario_by_sku[sku_id] = "low_but_safe_inbound_soon"
    for sku_id in pool[28:33]:
        scenario_by_sku[sku_id] = "watch_low_doc"
    # rest default to healthy

    # Suppliers
    with (OUT_DIR / "suppliers.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["supplier_id", "supplier_name"])
        w.writerows(suppliers)

    # Inventory
    inventory_rows: list[dict] = []
    for sku in skus:
        for loc_id, _loc_name in locations:
            case_pack = random_case_pack()
            min_order_qty = random_min_order(case_pack)
            # More realistic: lead times cluster by supplier/sku; keep deterministic per sku
            scenario = scenario_by_sku.get(sku.sku_id, "healthy")
            if scenario in ("expedite_no_inbound_long_lead",):
                lead = random.choice([21, 28])
            elif scenario in ("expedite_inbound_late", "order_now_below_rop"):
                lead = random.choice([14, 21])
            else:
                lead = random.choice([7, 10, 14])

            safety = random.choice([5, 7, 10])
            target = random.choice([21, 28])

            # Base demand level for the SKU (units/week)
            base_weekly = random.choice([45, 60, 80, 110, 140, 180, 220, 260])
            # Some locations sell more/less
            loc_mult = {"LOC-NORTH": 1.05, "LOC-CENTRAL": 1.0, "LOC-SOUTH": 0.9}[loc_id]
            base_weekly = int(base_weekly * loc_mult)

            avg_daily = base_weekly / 7.0
            reorder_point = avg_daily * lead + avg_daily * safety
            target_stock = avg_daily * target

            # On-hand seeding based on scenario (so the planning math drives the status)
            if scenario == "expedite_no_inbound_long_lead":
                # Stockout before lead time, no inbound
                on_hand = max(0, int(avg_daily * random.uniform(2.0, 6.0)))
            elif scenario == "expedite_inbound_late":
                # Stockout before next inbound; inbound exists but late
                on_hand = max(0, int(avg_daily * random.uniform(3.0, 7.0)))
            elif scenario == "order_now_below_rop":
                # Below reorder point but not necessarily immediate stockout
                on_hand = int(reorder_point * random.uniform(0.65, 0.92))
            elif scenario == "low_but_safe_inbound_soon":
                # Low on hand, but inbound arrives soon enough
                on_hand = max(0, int(avg_daily * random.uniform(3.0, 6.0)))
            elif scenario == "watch_low_doc":
                # Slightly low coverage, but above ROP
                on_hand = int(reorder_point * random.uniform(1.02, 1.25))
            else:
                # Healthy coverage (near or above target stock)
                on_hand = int(target_stock * random.uniform(0.95, 1.35))

            # Ensure some rows demonstrate MOQ bump behavior
            if min_order_qty and min_order_qty > 0 and scenario in ("order_now_below_rop", "watch_low_doc") and random.random() < 0.25:
                # Increase MOQ so that small replenishments get bumped
                min_order_qty = int(min_order_qty * 2)

            inventory_rows.append(
                dict(
                    sku_id=sku.sku_id,
                    sku_name=sku.sku_name,
                    location_id=loc_id,
                    supplier_id=sku.supplier_id,
                    current_on_hand_units=on_hand,
                    lead_time_days=lead if lead is not None else "",
                    safety_stock_days=safety if safety is not None else "",
                    min_order_qty=min_order_qty if min_order_qty is not None else "",
                    case_pack=case_pack if case_pack is not None else "",
                    target_days_of_cover=target,
                    _base_weekly=base_weekly,  # internal for sales generation
                    _scenario=scenario,
                )
            )

    # Write inventory.csv (omit internal column)
    with (OUT_DIR / "inventory.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "sku_id",
                "sku_name",
                "location_id",
                "supplier_id",
                "current_on_hand_units",
                "lead_time_days",
                "safety_stock_days",
                "min_order_qty",
                "case_pack",
                "target_days_of_cover",
            ]
        )
        for r in inventory_rows:
            w.writerow(
                [
                    r["sku_id"],
                    r["sku_name"],
                    r["location_id"],
                    r["supplier_id"],
                    r["current_on_hand_units"],
                    r["lead_time_days"],
                    r["safety_stock_days"],
                    r["min_order_qty"],
                    r["case_pack"],
                    r["target_days_of_cover"],
                ]
            )

    # Sales history (more believable patterns: light noise + occasional promo spike)
    with (OUT_DIR / "sales_history.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["sku_id", "location_id", "week_start", "units_sold"])
        for r in inventory_rows:
            sku_id = r["sku_id"]
            loc_id = r["location_id"]
            base_weekly = r["_base_weekly"]
            scenario = r["_scenario"]

            # Add some "zero recent sales" edge cases
            is_dead = random.random() < 0.05
            promo_week = random.choice(weeks[-6:]) if random.random() < 0.10 else None
            for wk in weeks:
                if is_dead and wk >= weeks[-4]:
                    units = 0
                else:
                    # gentle drift + noise
                    drift = random.choice([-0.02, 0.0, 0.02])
                    idx = weeks.index(wk)
                    level = base_weekly * (1 + drift * (idx / max(1, len(weeks) - 1)))
                    noise = random.gauss(0, base_weekly * 0.10)
                    units = max(0, int(level + noise))
                    if promo_week and wk == promo_week:
                        units = int(units * random.uniform(1.25, 1.6))

                # A few scenarios should have consistently higher demand, to justify expedite/order-now
                if scenario.startswith("expedite") and wk >= weeks[-4] and units > 0:
                    units = int(units * random.uniform(1.05, 1.15))
                w.writerow([sku_id, loc_id, wk.isoformat(), units])

    # Inbound POs (scenario-driven ETAs)
    inbound_rows: list[dict] = []
    po_seq = 1000
    for r in inventory_rows:
        sku_id = r["sku_id"]
        loc_id = r["location_id"]
        sup_id = r["supplier_id"]
        scenario = r["_scenario"]

        # Some scenarios intentionally have no inbound
        if scenario == "expedite_no_inbound_long_lead":
            continue

        # ETA: some before lead time horizon, some after
        lead = int(r["lead_time_days"]) if str(r["lead_time_days"]).strip() else random.choice([10, 14, 21])
        if scenario == "expedite_inbound_late":
            eta_days = lead + random.choice([7, 10, 14])  # late inbound
        elif scenario == "low_but_safe_inbound_soon":
            eta_days = random.choice([3, 5, 7])  # saves the item
        elif scenario == "order_now_below_rop":
            eta_days = random.choice([lead - 1 if lead > 1 else 1, lead + 3])  # mixed
        else:
            # Healthy/watch: typical cadence
            eta_days = random.choice([5, 7, lead - 1 if lead > 1 else 1])
        eta = today + timedelta(days=max(1, eta_days))

        case_pack = int(r["case_pack"]) if str(r["case_pack"]).strip() else random.choice([12, 24])
        qty = case_pack * random.choice([6, 8, 10, 12])

        inbound_rows.append(
            dict(
                po_id=f"PO-{po_seq}",
                sku_id=sku_id,
                location_id=loc_id,
                supplier_id=sup_id,
                qty_units=qty,
                eta_date=eta.isoformat(),
            )
        )
        po_seq += 1

    with (OUT_DIR / "inbound_pos.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["po_id", "sku_id", "location_id", "supplier_id", "qty_units", "eta_date"])
        for r in inbound_rows:
            w.writerow([r["po_id"], r["sku_id"], r["location_id"], r["supplier_id"], r["qty_units"], r["eta_date"]])

    print(f"Wrote sample CSVs to {OUT_DIR}")


if __name__ == "__main__":
    main()

