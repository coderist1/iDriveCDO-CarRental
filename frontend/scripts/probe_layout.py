from playwright.sync_api import sync_playwright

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

with sync_playwright() as p:
    page = p.chromium.launch(headless=True).new_context().new_page()
    page.goto("http://127.0.0.1:8080/contract/print.html", wait_until="networkidle")
    html = page.evaluate("(ctx) => window.iDrive.domain.rentalContractHtml(ctx)", CTX)
    page.evaluate(
        "(payload) => sessionStorage.setItem('idrive_contract_pdf_payload', JSON.stringify(payload))",
        {"html": html, "filename": "t.pdf", "bookingRef": CTX["bookingRef"]},
    )
    page.goto("http://127.0.0.1:8080/contract/print.html?embed=1", wait_until="networkidle")
    info = page.evaluate(
        """() => {
          document.body.classList.add('contract-print-embed');
          document.documentElement.style.width = '680px';
          document.body.style.width = '680px';
          var el = document.querySelector('#contract-print-root .rental-contract-doc');
          var r = el.getBoundingClientRect();
          return {
            rect: { left: r.left, top: r.top, width: r.width, height: r.height },
            offsetLeft: el.offsetLeft,
            scrollWidth: el.scrollWidth,
            bodyWidth: document.body.offsetWidth,
            win: { innerWidth: window.innerWidth, scrollX: window.scrollX }
          };
        }"""
    )
    print(info)
    page.screenshot(path=r"c:\Users\Acer\iDriveCDO-CarRental\frontend\.pdf-verify-out\print-page-screenshot.png", full_page=True)