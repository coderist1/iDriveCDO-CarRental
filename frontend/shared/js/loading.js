/**
 * Global speedometer loading gate — customer, staff/admin, and driver (all app pages).
 */
(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});
  var LOADING_MIN_MS = 900;
  var loadingShownAt = 0;
  var showGeneration = 0;
  var DEFAULT_MSG = "Getting your ride ready";

  function resolveMessage(message) {
    if (message == null || message === "") return DEFAULT_MSG;
    if (typeof message === "string") return message;
    if (message && typeof message.message === "string" && message.message) return message.message;
    return DEFAULT_MSG;
  }

  function setLoadingLabel(el, message) {
    if (!el) return;
    var p = el.querySelector(".app-loading-card > p");
    if (p) p.textContent = resolveMessage(message);
  }

  function loadingGaugeSvg() {
    var cx = 140;
    var cy = 152;
    function polar(deg, r) {
      var rad = (deg * Math.PI) / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }
    function tick(deg, len, innerW, outerW, rOuter, fill, cls) {
      var innerR = rOuter - len;
      var pts = [
        innerR + "," + -innerW / 2,
        rOuter + "," + -outerW / 2,
        rOuter + "," + outerW / 2,
        innerR + "," + innerW / 2
      ].join(" ");
      return (
        '<polygon class="' +
        (cls || "") +
        '" points="' +
        pts +
        '" fill="' +
        fill +
        '" transform="translate(' +
        cx +
        " " +
        cy +
        ") rotate(" +
        deg +
        ')"/>'
      );
    }
    var parts = [];
    var arcStart = polar(-158, 100);
    var arcEnd = polar(-42, 100);
    parts.push(
      '<path d="M ' +
        arcStart[0].toFixed(1) +
        " " +
        arcStart[1].toFixed(1) +
        " A 100 100 0 0 1 " +
        arcEnd[0].toFixed(1) +
        " " +
        arcEnd[1].toFixed(1) +
        '" fill="none" stroke="#141414" stroke-width="3.2" stroke-linecap="round"/>'
    );
    var i;
    var deg;
    for (i = 0; i < 8; i += 1) {
      deg = -152 + i * 14;
      parts.push(tick(deg, 8 + i * 2.4, 2.2 + i * 0.4, 3 + i * 0.55, 108, "#141414"));
    }
    for (i = 0; i < 4; i += 1) {
      deg = -30 + i * 16;
      parts.push(
        tick(deg, 28 + i * 8, 8 + i * 1.6, 13 + i * 3, 114, "#e10600", "app-loading-red app-loading-red-" + (i + 1))
      );
    }
    parts.push(
      '<g class="app-loading-needle">' +
        '<polygon points="82,152 132,144.5 258,152 132,159.5" fill="#141414"/>' +
        '<circle class="app-loading-hub" cx="140" cy="152" r="13.5" fill="#141414"/>' +
        "</g>"
    );
    return (
      '<svg class="app-loading-gauge" viewBox="0 0 280 190" aria-hidden="true">' +
      parts.join("") +
      "</svg>"
    );
  }

  function ensureLoadingStyle() {
    var style = document.getElementById("app-loading-style");
    /* Drop any leftover car-on-road stylesheet from older cached app.js builds. */
    if (style && /app-loading-road|app-loading-car/.test(style.textContent || "")) {
      style.parentNode.removeChild(style);
      style = null;
    }
    if (style) return;
    style = document.createElement("style");
    style.id = "app-loading-style";
    style.textContent = [
      ".app-loading{position:fixed;inset:0;z-index:20000;display:flex;align-items:center;justify-content:center;background:#f6f6f4;color:#141414;font-family:Inter,Segoe UI,sans-serif}",
      ".app-loading.is-done{opacity:0;pointer-events:none;transition:opacity .32s ease}",
      ".app-loading-card{display:flex;flex-direction:column;align-items:center;gap:14px;width:min(320px,82vw)}",
      ".app-loading-gauge{width:100%;height:auto;overflow:visible;display:block}",
      ".app-loading-needle{transform-box:view-box;transform-origin:140px 152px;animation:app-loading-needle 2.35s cubic-bezier(.42,.02,.52,1) infinite}",
      ".app-loading-hub{transform-box:view-box;transform-origin:140px 152px;animation:app-loading-hub 2.35s ease-in-out infinite}",
      ".app-loading-red{opacity:1}",
      ".app-loading-red-1{animation:app-loading-lit 2.35s ease-in-out infinite}",
      ".app-loading-red-2{animation:app-loading-lit 2.35s ease-in-out infinite .06s}",
      ".app-loading-red-3{animation:app-loading-lit 2.35s ease-in-out infinite .12s}",
      ".app-loading-red-4{animation:app-loading-lit 2.35s ease-in-out infinite .18s}",
      ".app-loading p{margin:0;font-size:.9rem;font-weight:750;letter-spacing:.08em;text-transform:uppercase}",
      "@keyframes app-loading-needle{0%{transform:rotate(-140deg)}30%{transform:rotate(-18deg)}48%{transform:rotate(14deg)}56%{transform:rotate(4deg)}66%{transform:rotate(18deg)}100%{transform:rotate(-140deg)}}",
      "@keyframes app-loading-lit{0%,35%,100%{filter:none}48%,68%{filter:drop-shadow(0 0 7px rgba(225,6,0,.55))}}",
      "@keyframes app-loading-hub{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}",
      "@media (prefers-reduced-motion:reduce){.app-loading-needle,.app-loading-hub,.app-loading-red-1,.app-loading-red-2,.app-loading-red-3,.app-loading-red-4{animation:none}.app-loading-needle{transform:rotate(12deg)}}"
    ].join("");
    document.head.appendChild(style);
  }

  function paintLoadingCard(el, label) {
    el.classList.remove("is-done");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("data-loader", "speedometer");
    el.innerHTML =
      '<div class="app-loading-card">' +
      loadingGaugeSvg() +
      "<p>" +
      label.replace(/</g, "&lt;") +
      "</p>" +
      "</div>";
  }

  function show(message) {
    ensureLoadingStyle();
    showGeneration += 1;
    loadingShownAt = Date.now();
    global.__idriveLoadingShownAt = loadingShownAt;
    var label = resolveMessage(message);
    var body = document.body;
    if (!body) return;
    var el = document.getElementById("app-loading");
    if (!el) {
      el = document.createElement("div");
      el.id = "app-loading";
      el.className = "app-loading";
      body.insertBefore(el, body.firstChild);
    }
    /* Always rebuild so a cached car-on-road markup cannot stick around. */
    paintLoadingCard(el, label);
  }

  function hide() {
    var el = document.getElementById("app-loading");
    if (!el) return;
    if (!loadingShownAt) loadingShownAt = global.__idriveLoadingShownAt || Date.now();
    var gen = showGeneration;
    var wait = Math.max(0, LOADING_MIN_MS - (Date.now() - loadingShownAt));
    setTimeout(function () {
      if (gen !== showGeneration) return;
      el.classList.add("is-done");
      setTimeout(function () {
        if (gen !== showGeneration) return;
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 340);
    }, wait);
  }

  function showSigningIn() {
    show("Signing in");
  }

  function showSigningOut() {
    show("Signing out");
  }

  NS.loading = {
    show: show,
    hide: hide,
    showSigningIn: showSigningIn,
    showSigningOut: showSigningOut,
    minMs: LOADING_MIN_MS
  };
})(window);