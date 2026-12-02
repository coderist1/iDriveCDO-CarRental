"""Export PDF with Mathew booking-like context and rasterize."""
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / ".pdf-verify-out" / "after-fix"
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
    "pickupTime": "08:00",
    "returnTime": "18:00",
    "destination": "Montalvan Burgos, Cagayan de Oro → Montalvan Burgos, Cagayan de Oro",
    "fuel": "Full",
    "odometer": "13500",
    "purpose": "Chauffeur hire",
    "driveMode": "chauffeur",
}

OUT.mkdir(parents=True, exist_ok=True)
pdf = OUT / "contract-user-like.pdf"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_context(accept_downloads=True).new_page()
    page.goto(f"{BASE}/contract/print.html", wait_until="networkidle")
    html = page.evaluate("(ctx) => window.iDrive.domain.rentalContractHtml(ctx)", CTX)
    page.evaluate(
        "(payload) => sessionStorage.setItem('idrive_contract_pdf_payload', JSON.stringify(payload))",
        {"html": html, "filename": pdf.name, "bookingRef": CTX["bookingRef"]},
    )
    page.goto(f"{BASE}/contract/print.html?embed=1", wait_until="networkidle")
    with page.expect_download(timeout=120_000) as di:
        page.evaluate("(n) => window.iDrive.contractPrint.runHtml2PdfExport(n)", pdf.name)
    di.value.save_as(str(pdf))
    browser.close()

import pymupdf

doc = pymupdf.open(pdf)
print("pages", doc.page_count)
for i in range(doc.page_count):
    doc.load_page(i).get_pixmap(dpi=150).save(str(OUT / f"page-{i + 1}.png"))
print("saved", pdf)