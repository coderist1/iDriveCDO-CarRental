(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-page");
    var access = document.body.getAttribute("data-auth");
    var SYNC_KEY = "idrive_lastSync";
    var SYNC_WAIT_MS = 20000;

    function markSynced() {
      try {
        sessionStorage.setItem(SYNC_KEY, String(Date.now()));
      } catch (e) {
        /* sync still applied for this page */
      }
    }

    function showLoading(message) {
      if (NS.loading && NS.loading.show) {
        NS.loading.show(message);
        return;
      }
      /* Older cached pages may omit loading.js — pull the speedometer in. */
      if (document.getElementById("idrive-loading-src")) return;
      var s = document.createElement("script");
      s.id = "idrive-loading-src";
      s.src = (document.body.getAttribute("data-base") || "../") + "shared/js/loading.js?v=20261128bk";
      s.onload = function () {
        if (NS.loading && NS.loading.show) NS.loading.show(message);
      };
      (document.head || document.documentElement).appendChild(s);
    }

    function hideLoading() {
      if (NS.loading && NS.loading.hide) NS.loading.hide();
    }

    /* Global speedometer on every app page (boot-loading.js shows it earlier when present). */
    showLoading();

    var needsAuthGate = access && access !== "public";

    if (location.protocol === "file:") {
      var ban = document.createElement("div");
      ban.className = "file-protocol-banner";
      ban.innerHTML =
        "Open this app with <strong>frontend/start-server.bat</strong> (http://localhost:8080). " +
        "Login and register will not keep you signed in when using file:// in most browsers.";
      document.body.insertBefore(ban, document.body.firstChild);
    }

    try {
      if (NS.domain && NS.domain.seedIfNeeded) NS.domain.seedIfNeeded();
    } catch (e) {
      console.error("iDrive seed failed", e);
    }

    try {
      if (NS.ui && NS.ui.mountChrome) NS.ui.mountChrome();
    } catch (e) {
      console.error("iDrive chrome failed", e);
    }

    try {
      var user = NS.auth && NS.auth.enforcePageAccess ? NS.auth.enforcePageAccess() : null;
      if (needsAuthGate && !user) {
        hideLoading();
        if (page === "book" && NS.ui && NS.ui.openAuthModal) {
          var flow = document.getElementById("booking-flow");
          if (flow) flow.hidden = true;
          var bookAuth = {
            stay: true,
            onClose: function () {
              var gate = document.getElementById("book-signin-gate");
              if (!gate) {
                gate = document.createElement("div");
                gate.id = "book-signin-gate";
                gate.className = "form-card";
                gate.innerHTML =
                  "<h1>Sign in to book</h1>" +
                  "<p>Sign in or create an account to continue this booking.</p>" +
                  '<button type="button" class="btn btn-gold" id="book-signin-again">Sign in</button>';
                var layout = document.querySelector(".layout");
                if (layout) layout.appendChild(gate);
                gate.querySelector("#book-signin-again").addEventListener("click", function () {
                  gate.hidden = true;
                  NS.ui.openAuthModal(null, bookAuth);
                });
              }
              gate.hidden = false;
            },
            onSuccess: function (signedIn) {
              var gate = document.getElementById("book-signin-gate");
              if (gate) gate.hidden = true;
              if (!signedIn || signedIn.role === "customer") {
                if (flow) flow.hidden = false;
                if (NS.ui.mountChrome) NS.ui.mountChrome();
                startWithSync();
                return;
              }
              location.href = NS.routes.href(signedIn.role === "driver" ? "driverHome" : "adminHome");
            }
          };
          NS.ui.openAuthModal(null, bookAuth);
        }
        return;
      }
    } catch (e) {
      console.error("iDrive access check failed", e);
    }

    function runPage() {
      try {
        if (page && NS.pages && typeof NS.pages[page] === "function") NS.pages[page]();
      } catch (e) {
        console.error("iDrive page init failed", e);
        var host = document.getElementById("form-alert") || document.getElementById("toast-host");
        if (host) {
          host.hidden = false;
          host.textContent = "Page failed to start: " + (e && e.message ? e.message : e);
        }
      }
    }

    function startWithSync() {
      var canSync = !!(NS.api && NS.domain && NS.domain.syncAllFromApi);
      showLoading();
      var started = false;
      function liveIntervalFor(user) {
      if (!user) return 0;
      if (user.role === "admin" || user.role === "staff") return 4000;
      if (user.role === "driver") return 6000;
      if (user.role === "customer") return 8000;
      return 0;
    }

    function startLiveUpdates() {
      if (!NS.liveSync || !NS.liveSync.start) return;
      var user = NS.auth && NS.auth.current ? NS.auth.current() : null;
      var ms = liveIntervalFor(user);
      if (!ms || !canSync) return;
      NS.liveSync.start({ intervalMs: ms });
    }

    function startOnce() {
        if (started) return;
        started = true;
        runPage();
        startLiveUpdates();
        requestAnimationFrame(function () {
          requestAnimationFrame(hideLoading);
        });
      }
      if (!needsAuthGate || !canSync) {
        startOnce();
        return;
      }
      var sync = NS.domain.syncAllFromApi().then(
        function (applied) {
          if (applied) markSynced();
          if (NS.auth && NS.auth.current) NS.auth.current();
        },
        function (e) {
          console.warn("iDrive: could not sync from the backend; showing local data.", e);
        }
      );
      setTimeout(startOnce, SYNC_WAIT_MS);
      sync.then(startOnce, startOnce);
    }

    if (NS.ui && NS.ui.bindPasswordToggles) NS.ui.bindPasswordToggles(document);
    startWithSync();
  });
})(window);
