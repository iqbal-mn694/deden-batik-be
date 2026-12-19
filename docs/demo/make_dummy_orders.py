"""Generate a labelled DUMMY order file for demos (12 months, Dec 2025 - Nov 2026).

Not real data. Monthly totals per motif stay inside the range the LSTM model was scaled on
(ml-service-batik model_metadata.json), so /forecast returns status "ok" for the 4 supported motifs.
Run:  python3 docs/demo/make_dummy_orders.py > docs/demo/contoh-impor-dummy-12-bulan.csv
"""

import csv
import random
import sys

random.seed(176)

MONTHS = [f"2025-12"] + [f"2026-{m:02d}" for m in range(1, 12)]
# Base monthly quantity per motif; Mar (Lebaran 2026) and Dec get a lift.
BASE = {"Ondel": 330, "Sasiko": 160, "Truntum": 90, "Melati": 80, "Kotak": 45, "Garis": 30}
LIFT = {"2025-12": 1.15, "2026-03": 1.45, "2026-04": 1.1, "2026-08": 1.1}
COLORS = ["Biru", "Merah", "Hijau", "Coklat", "Ungu", "Toska", "Hitam"]
CITIES = ["Tasikmalaya"] * 6 + ["Bandung"] * 2 + ["Garut", "Ciamis", "Jakarta", "Bogor"]
SIZES = [10, 10, 20, 20, 30, 50]

writer = csv.writer(sys.stdout, lineterminator="\n")
writer.writerow(["tanggal", "motif", "warna", "jumlah", "asal_pelanggan"])
for i, month in enumerate(MONTHS):
    trend = 1 + 0.015 * i
    for motif, base in BASE.items():
        target = round(base * trend * LIFT.get(month, 1.0) * random.uniform(0.9, 1.1))
        left = target
        while left > 0:
            qty = min(random.choice(SIZES), left)
            left -= qty
            day = random.randint(1, 28)
            writer.writerow([f"{month}-{day:02d}", motif, random.choice(COLORS), qty, random.choice(CITIES)])
