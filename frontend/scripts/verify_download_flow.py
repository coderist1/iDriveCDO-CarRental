"""Verify contract PDF export completes in the same page (no iframe)."""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / ".pdf-verify-out" / "dl-fix"
BASE = "http://127.0.0.1:8080"
CTX = {
    "bookingRef": "IDR-20261130-A55569",
    "renterName": "Mathew John Kinkito Polinar",
    "renterAddress": "157 Magsaysay Street, Cdoc",
    "renterContact": "09058887777",
    "renterIdType": "Passport",
    "renterIdNo": "P2805187D",
    "vehicleLabel": "Mitsubishi Strada GLS 2.4D 2024",
    "plate": "CDO-4001",
    "dailyRate": 2800,
    "days": 9,
    "startDate": "2026-12-01",
    "endDate": "2026-12-10",
    "pickupTime": "09:00",
    "returnTime": "09:00",
    "destination": "Montalvan Burgos, Cagayan de Oro → Montalvan Burgos, Cagayan de Oro",
    "fuel": "Full",
    "odometer": "13500",
    "purpose": "Chauffeur hire",
}

OUT.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    page.goto(f"{BASE}/booking/booking-detail.html", wait_until="networkidle")
    html = page.evaluate("(ctx) => window.iDrive.domain.rentalContractHtml(ctx)", CTX)
    with page.expect_download(timeout=120_000) as di:
        page.evaluate(
            """(args) => {
              return window.iDrive.ui.downloadContractPdf(
                args.html,
                null,
                null,
                { bookingRef: args.ref }
              );
            }""",
            {"html": html, "ref": CTX["bookingRef"]},
        )
    download = di.value
    path = OUT / download.suggested_filename
    download.save_as(str(path))
    print("downloaded", path, "size", path.stat().st_size)
    browser.close()