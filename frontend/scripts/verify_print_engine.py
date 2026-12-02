"""Compare Playwright print-engine PDF vs html2pdf."""
from pathlib import Path
import pymupdf
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / ".pdf-verify-out"
BASE = "http://127.0.0.1:8080"
CONTEXT = {
    "bookingRef": "IDR-20261130-A55569",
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
}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    page.goto(f"{BASE}/contract/print.html", wait_until="networkidle")
    html = page.evaluate("(ctx) => window.iDrive.domain.rentalContractHtml(ctx)", CONTEXT)
    page.evaluate(
        "(payload) => sessionStorage.setItem('idrive_contract_pdf_payload', JSON.stringify(payload))",
        {"html": html, "filename": "x.pdf", "bookingRef": CONTEXT["bookingRef"]},
    )
    page.goto(f"{BASE}/contract/print.html?embed=1", wait_until="networkidle")
    OUT.mkdir(parents=True, exist_ok=True)
    pdf_path = OUT / "contract-print-engine.pdf"
    page.pdf(
        path=str(pdf_path),
        format="A4",
        print_background=True,
        margin={"top": "15mm", "right": "15mm", "bottom": "15mm", "left": "15mm"},
    )
    browser.close()

doc = pymupdf.open(pdf_path)
text = doc.load_page(0).get_text()
print(text[:400])
blocks = [b for b in doc.load_page(0).get_text("blocks") if b[4].strip()]
if blocks:
    print("min_x", min(b[0] for b in blocks), "max_x", max(b[2] for b in blocks), "page_w", doc.load_page(0).rect.width)
doc.load_page(0).get_pixmap(dpi=120).save(str(OUT / "print-engine-page-1.png"))
print("wrote", pdf_path)