from pathlib import Path
from playwright.sync_api import sync_playwright
import pymupdf

OUT = Path(__file__).resolve().parent.parent / ".pdf-verify-out"
CTX = {
    "bookingRef": "IDR-20261130-A55569",
    "renterName": "Juan Dela Cruz",
    "renterAddress": "Cagayan de Oro City",
    "renterContact": "+63 912 345 6789",
    "renterIdType": "Driver License",
    "renterIdNo": "N01",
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


def run(label, html2canvas_extra):
    opts = {
        "margin": 15,
        "filename": "t.pdf",
        "image": {"type": "jpeg", "quality": 0.92},
        "html2canvas": {
            "scale": 2,
            "scrollX": 0,
            "scrollY": 0,
            "x": 0,
            "y": 0,
            "useCORS": True,
            "logging": False,
            "backgroundColor": "#ffffff",
            **html2canvas_extra,
        },
        "jsPDF": {"unit": "mm", "format": "a4", "orientation": "portrait"},
        "pagebreak": {"mode": ["css", "legacy"], "avoid": ["li", "h2", ".contract-field"]},
    }
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_context(accept_downloads=True).new_page()
        page.goto("http://127.0.0.1:8080/contract/print.html", wait_until="networkidle")
        html = page.evaluate("(ctx) => window.iDrive.domain.rentalContractHtml(ctx)", CTX)
        page.evaluate(
            "(payload) => sessionStorage.setItem('idrive_contract_pdf_payload', JSON.stringify(payload))",
            {"html": html, "filename": "t.pdf", "bookingRef": CTX["bookingRef"]},
        )
        page.goto("http://127.0.0.1:8080/contract/print.html?embed=1", wait_until="networkidle")
        with page.expect_download(timeout=120_000) as di:
            page.evaluate(
                """(o) => {
                  return window.html2pdf().set(o).from(document.querySelector('#contract-print-root .rental-contract-doc')).save();
                }""",
                opts,
            )
        path = OUT / f"{label}.pdf"
        di.value.save_as(str(path))
        browser.close()
    doc = pymupdf.open(path)
    pix = doc.load_page(0).get_pixmap(dpi=120)
    pix.save(str(OUT / f"{label}-page1.png"))
    print(label, "pages", doc.page_count, "->", path.name)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    run("h2p-none", {})
    run("h2p-w680", {"windowWidth": 680, "width": 680})
    run("h2p-w794", {"windowWidth": 794})