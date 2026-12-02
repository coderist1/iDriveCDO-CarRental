/**
 * Standalone contract print/PDF view (outside modals).
 */
(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});
  var PAYLOAD_KEY = "idrive_contract_pdf_payload";
  var MSG_TYPE = "idrive-contract-pdf";

  function qs(name) {
    try {
      return new URLSearchParams(global.location.search).get(name);
    } catch (e) {
      return null;
    }
  }

  function findBookingByRef(ref) {
    ref = String(ref || "").trim();
    if (!ref || !NS.domain || !NS.domain.bookings) return null;
    var list = NS.domain.bookings();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].ref === ref) return list[i];
    }
    return null;
  }

  function normalizeBodyHtml(html) {
    html = String(html || "").trim();
    if (!html) return "";
    if (html.indexOf("rental-contract-doc") === -1) {
      html = '<div class="rental-contract-doc">' + html + "</div>";
    }
    return html;
  }

  function loadScriptOnce(src, flag) {
    return new Promise(function (resolve, reject) {
      if (global[flag]) {
        resolve();
        return;
      }
      var script = document.createElement("script");
      script.src = src;
      script.setAttribute("data-pdf-lib", flag);
      script.onload = function () {
        global[flag] = true;
        resolve();
      };
      script.onerror = function () {
        reject(new Error("Could not load PDF exporter."));
      };
      document.head.appendChild(script);
    });
  }

  function loadPdfLibs() {
    return loadScriptOnce(
      "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js",
      "__idriveJsPdf"
    )
      .then(function () {
        return loadScriptOnce(
          "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js",
          "__idriveHtml2Canvas"
        );
      })
      .then(function () {
        if (!global.html2canvas || !(global.jspdf && global.jspdf.jsPDF)) {
          throw new Error("PDF tools failed to load.");
        }
      });
  }

  function defaultFilename(bookingRef) {
    var stamp = new Date();
    function two(n) {
      return (n < 10 ? "0" : "") + n;
    }
    var stampName =
      stamp.getFullYear() + two(stamp.getMonth() + 1) + two(stamp.getDate());
    var base = "iDrive-car-rental-contract-" + stampName;
    if (bookingRef) base += "-" + String(bookingRef).replace(/[^\w-]+/g, "");
    return base + ".pdf";
  }

  function postToParent(status, message) {
    if (qs("embed") !== "1" || !global.parent || global.parent === global) return;
    try {
      global.parent.postMessage(
        { type: MSG_TYPE, status: status, message: message || "" },
        global.location.origin
      );
    } catch (e) {
      /* cross-origin parent — ignore */
    }
  }

  function runHtml2PdfExport(filename) {
    var root = document.getElementById("contract-print-root");
    var captureNode = root && root.querySelector(".rental-contract-doc");
    if (!captureNode) {
      return Promise.reject(new Error("Contract content is missing."));
    }

    if (qs("embed") === "1" && document.body) {
      document.body.classList.add("contract-print-embed");
    }

    try {
      document.documentElement.style.margin = "0";
      document.documentElement.style.padding = "0";
      document.documentElement.style.width = "680px";
      document.body.style.margin = "0";
      document.body.style.padding = "0";
      document.body.style.width = "680px";
      global.scrollTo(0, 0);
    } catch (e2) {
      /* ignore */
    }

    var outName = filename || defaultFilename();
    var prevPad = captureNode.style.paddingBottom;
    captureNode.style.paddingBottom = "32px";

    function restorePad() {
      captureNode.style.paddingBottom = prevPad || "";
    }

    function waitForPaint() {
      return new Promise(function (resolve) {
        requestAnimationFrame(function () {
          requestAnimationFrame(resolve);
        });
      });
    }

    return waitForPaint()
      .then(function () {
        return loadPdfLibs();
      })
      .then(function () {
        var html2canvas = global.html2canvas;
        var JsPDF = global.jspdf.jsPDF;

        return html2canvas(captureNode, {
          scale: 2,
          scrollX: 0,
          scrollY: 0,
          x: 0,
          y: 0,
          width: 680,
          windowWidth: 680,
          useCORS: true,
          logging: false,
          backgroundColor: "#ffffff"
        }).then(function (canvas) {
          restorePad();
          var pdf = new JsPDF({
            unit: "mm",
            format: "a4",
            orientation: "portrait",
            compress: true
          });
          var margin = 15;
          var pageHeight = pdf.internal.pageSize.getHeight();
          var innerWidth = pdf.internal.pageSize.getWidth() - margin * 2;
          var innerHeight = pageHeight - margin * 2 - 0.2;
          var pxToMm = innerWidth / canvas.width;
          var sliceHeightPx = Math.max(1, Math.floor(innerHeight / pxToMm) - 4);
          var sliceCanvas = document.createElement("canvas");
          var sliceCtx = sliceCanvas.getContext("2d");
          var yPx = 0;
          var pageIndex = 0;

          while (yPx < canvas.height) {
            var chunkPx = Math.min(sliceHeightPx, canvas.height - yPx);
            sliceCanvas.width = canvas.width;
            sliceCanvas.height = chunkPx;
            sliceCtx.fillStyle = "#ffffff";
            sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
            sliceCtx.drawImage(
              canvas,
              0,
              yPx,
              canvas.width,
              chunkPx,
              0,
              0,
              canvas.width,
              chunkPx
            );
            var imgData = sliceCanvas.toDataURL("image/jpeg", 0.92);
            var imgHeightMm = Math.min(chunkPx * pxToMm, innerHeight);
            if (pageIndex > 0) pdf.addPage();
            pdf.addImage(imgData, "JPEG", margin, margin, innerWidth, imgHeightMm);
            yPx += chunkPx;
            pageIndex += 1;
          }

          var blob = pdf.output("blob");
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url;
          a.download = outName;
          a.rel = "noopener";
          a.style.display = "none";
          document.body.appendChild(a);
          a.click();
          global.setTimeout(function () {
            URL.revokeObjectURL(url);
            if (a.parentNode) a.parentNode.removeChild(a);
          }, 1500);
        });
      })
      .catch(function (err) {
        restorePad();
        throw err;
      });
  }

  function resolveContent() {
    var embed = qs("embed") === "1";
    var bookingRef = qs("booking");

    if (embed) {
      var raw = null;
      try {
        raw = global.sessionStorage.getItem(PAYLOAD_KEY);
      } catch (e) {
        raw = null;
      }
      if (!raw) return { html: "", filename: defaultFilename(), bookingRef: "" };
      try {
        var payload = JSON.parse(raw);
        return {
          html: normalizeBodyHtml(payload.html),
          filename: payload.filename || defaultFilename(payload.bookingRef),
          bookingRef: payload.bookingRef || ""
        };
      } catch (e2) {
        return { html: "", filename: defaultFilename(), bookingRef: "" };
      }
    }

    if (bookingRef && NS.domain && NS.domain.rentalContractHtml) {
      var booking = findBookingByRef(bookingRef);
      if (!booking) return { html: "", filename: defaultFilename(bookingRef), bookingRef: bookingRef };
      var ctx =
        NS.domain.contractContextFromBooking
          ? NS.domain.contractContextFromBooking(booking)
          : {};
      return {
        html: NS.domain.rentalContractHtml(ctx),
        filename: defaultFilename(bookingRef),
        bookingRef: bookingRef
      };
    }

    return { html: "", filename: defaultFilename(), bookingRef: "" };
  }

  function bindToolbar(exportPdf, browserPrint) {
    var toolbar = document.getElementById("contract-print-toolbar");
    if (!toolbar) return;
    if (qs("embed") === "1") return;
    toolbar.hidden = false;
    var pdfBtn = document.getElementById("contract-print-save-pdf");
    var printBtn = document.getElementById("contract-print-browser");
    if (pdfBtn) pdfBtn.addEventListener("click", exportPdf);
    if (printBtn) printBtn.addEventListener("click", browserPrint);
  }

  function init() {
    var auto = qs("auto");
    if (qs("embed") === "1" && document.body) {
      document.body.classList.add("contract-print-embed");
    }
    var content = resolveContent();
    var root = document.getElementById("contract-print-root");
    var empty = document.getElementById("contract-print-empty");

    if (!content.html) {
      if (root) root.innerHTML = "";
      if (empty) empty.hidden = false;
      if (auto === "pdf") postToParent("err", "Contract content is missing.");
      return;
    }

    if (root) root.innerHTML = content.html;
    if (empty) empty.hidden = true;

    function exportPdf() {
      return runHtml2PdfExport(content.filename);
    }

    function browserPrint() {
      try {
        global.print();
      } catch (e) {
        /* ignore */
      }
    }

    bindToolbar(function () {
      exportPdf().catch(function (err) {
        alert((err && err.message) || "Could not download PDF.");
      });
    }, browserPrint);

    if (auto === "print") {
      requestAnimationFrame(function () {
        browserPrint();
      });
      return;
    }

    if (auto === "pdf") {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          exportPdf()
            .then(function () {
              postToParent("ok");
            })
            .catch(function (err) {
              postToParent("err", (err && err.message) || "PDF export failed.");
            });
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  NS.contractPrint = {
    runHtml2PdfExport: runHtml2PdfExport,
    resolveContent: resolveContent,
    MSG_TYPE: MSG_TYPE,
    PAYLOAD_KEY: PAYLOAD_KEY
  };
})(window);