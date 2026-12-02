/**
 * Generates a contract PDF via the isolated print view and rasterizes pages for visual check.
 * Usage (from frontend/): node scripts/verify-contract-pdf.mjs [bookingRef]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", ".pdf-verify-out");
const bookingRef = process.argv[2] || "IDR-20261130-A55569";
const baseUrl = process.env.IDRIVE_PDF_BASE || "http://127.0.0.1:8080";

async function ensureOut() {
  fs.mkdirSync(outDir, { recursive: true });
}

async function rasterizePdf(pdfPath) {
  try {
    const fitz = await import("fitz-utils").catch(() => null);
    if (fitz) return;
  } catch (e) {
    /* noop */
  }
  const { execSync } = await import("node:child_process");
  const prefix = path.join(outDir, "page");
  try {
    execSync(`pdftoppm -png -r 150 "${pdfPath}" "${prefix}"`, { stdio: "inherit" });
    console.log("Rasterized with pdftoppm:", prefix + "-*.png");
    return;
  } catch (e) {
    /* fall through */
  }
  try {
    const pymupdf = await import("pymupdf");
    const doc = pymupdf.open(pdfPath);
    for (let i = 0; i < doc.page_count; i++) {
      const page = doc.load_page(i);
      const pix = page.get_pixmap({ dpi: 150 });
      const png = path.join(outDir, `page-${i + 1}.png`);
      pix.save(png);
      console.log("Wrote", png);
    }
    doc.close();
  } catch (e2) {
    console.warn("Install pdftoppm or pymupdf to rasterize pages. PDF at:", pdfPath);
  }
}

async function main() {
  await ensureOut();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  const url =
    bookingRef.indexOf("embed") >= 0
      ? `${baseUrl}/contract/print.html`
      : `${baseUrl}/contract/print.html?booking=${encodeURIComponent(bookingRef)}`;

  await page.goto(url, { waitUntil: "networkidle" });

  const hasDoc = await page.locator("#contract-print-root .rental-contract-doc").count();
  if (!hasDoc) {
    console.error("No contract rendered. Seed localStorage bookings or use embed mode.");
    await browser.close();
    process.exit(1);
  }

  const downloadPromise = page.waitForEvent("download", { timeout: 120000 }).catch(() => null);
  await page.evaluate(async () => {
    if (window.iDrive && window.iDrive.contractPrint) {
      await window.iDrive.contractPrint.runHtml2PdfExport("verify-contract.pdf");
    }
  });
  const download = await downloadPromise;
  const pdfPath = path.join(outDir, `contract-${bookingRef.replace(/[^\w-]+/g, "")}.pdf`);
  if (download) {
    await download.saveAs(pdfPath);
    console.log("Saved PDF:", pdfPath);
    await rasterizePdf(pdfPath);
  } else {
    console.error("No download event — export may have failed.");
    process.exitCode = 1;
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});