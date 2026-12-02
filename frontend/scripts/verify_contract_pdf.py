"""Export contract PDF via print view and validate layout (no horizontal clip)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pymupdf
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / ".pdf-verify-out"
BASE = "http://127.0.0.1:8080"
BOOKING_REF = sys.argv[1] if len(sys.argv) > 1 else "IDR-20261130-A55569"

CONTEXT = {
    "bookingRef": BOOKING_REF,
    "renterName": "Juan Dela Cruz",
    "renterAddress": "Cagayan de Oro City",
    "renterContact": "+63 912 345 6789",
    "renterIdType": "Driver's License",
    "renterIdNo": "N01-12-345678",
    "vehicleLabel": "Toyota Vios 2022",
    "plate": "ABC 1234",
    "dailyRate": 2500,
    "days": 3,
    "startDate": "2026-11-30",
    "endDate": "2026-12-02",
    "pickupTime": "09:00",
    "returnTime": "18:00",
    "destination": "Bukidnon",
    "fuel": "Full",
    "odometer": "45000",
    "purpose": "Self-drive rental",
    "acceptedAt": "",
}


def page_layout_ok(pix: pymupdf.Pixmap) -> tuple[bool, str]:
    samples = pix.samples
    w, h = pix.width, pix.height

    def row_ink_fraction(y: int, x0: int, x1: int) -> float:
        ink = 0
        n = 0
        for x in range(x0, x1, 2):
            i = (y * w + x) * pix.n
            if i + pix.n - 1 >= len(samples):
                continue
            r, g, b = samples[i], samples[i + 1], samples[i + 2]
            if r < 245 or g < 245 or b < 245:
                ink += 1
            n += 1
        return ink / max(n, 1)

    y = int(h * 0.18)
    left_ink = row_ink_fraction(y, int(w * 0.05), int(w * 0.35))
    right_ink = row_ink_fraction(y, int(w * 0.65), int(w * 0.95))
    if left_ink < 0.02 and right_ink > 0.04:
        return False, "content shifted right (blank left band)"
    if left_ink < 0.015:
        return False, "no content near left margin"
    if right_ink < 0.015:
        return False, "content missing on right (possible clip)"
    return True, f"ok left_ink={left_ink:.3f} right_ink={right_ink:.3f}"


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    pdf_path = OUT / f"contract-{BOOKING_REF.replace(' ', '-')}.pdf"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(accept_downloads=True)
        page = context.new_page()
        page.goto(f"{BASE}/contract/print.html", wait_until="networkidle")

        html = page.evaluate(
            """(ctx) => window.iDrive.domain.rentalContractHtml(ctx)""", CONTEXT
        )
        page.evaluate(
            """(payload) => {
              sessionStorage.setItem(
                'idrive_contract_pdf_payload',
                JSON.stringify(payload)
              );
            }""",
            {"html": html, "filename": pdf_path.name, "bookingRef": BOOKING_REF},
        )
        page.goto(f"{BASE}/contract/print.html?embed=1", wait_until="networkidle")

        with page.expect_download(timeout=120_000) as download_info:
            page.evaluate(
                """(name) => window.iDrive.contractPrint.runHtml2PdfExport(name)""",
                pdf_path.name,
            )
        download = download_info.value
        download.save_as(str(pdf_path))
        browser.close()

    doc = pymupdf.open(pdf_path)
    if doc.page_count < 1:
        print("FAIL: empty PDF")
        return 1
    if doc.page_count > 8:
        print("WARN: many pages", doc.page_count)

    all_ok = True
    for i in range(doc.page_count):
        pix = doc.load_page(i).get_pixmap(dpi=120)
        pix.save(str(OUT / f"page-{i + 1}.png"))
        ok, msg = page_layout_ok(pix)
        status = "PASS" if ok else "FAIL"
        print(f"Page {i + 1}: {status} — {msg}")
        if not ok:
            all_ok = False

    print("PDF:", pdf_path)
    print("Images:", OUT / "page-*.png")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())