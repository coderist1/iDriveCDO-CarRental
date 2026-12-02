/**
 * Polls the backend and refreshes open desk/customer views without a full page reload.
 */
(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});
  var timer = null;
  var inFlight = false;
  var lastFingerprint = "";
  var lastIncoming = -1;
  var lastReturns = -1;
  var fullSyncEvery = 0;

  function listThreads() {
    return NS.store ? NS.store.get("threads", []) : [];
  }

  function dataFingerprint() {
    try {
      var parts = [];
      if (NS.domain && NS.domain.bookings) {
        parts.push(
          NS.domain
            .bookings()
            .map(function (b) {
              return [
                b.id,
                b.apiId != null ? b.apiId : "",
                b.status,
                b.paymentStatus,
                b.updatedAt || "",
                b.createdAt || "",
                b.returnRequestedAt || "",
                b.startRequestedAt || ""
              ].join(":");
            })
            .join("|")
        );
      }
      parts.push(
        "t:" +
          listThreads()
            .map(function (t) {
              return [t.id, t.unreadStaff ? 1 : 0, t.updatedAt || "", (t.messages || []).length].join(":");
            })
            .join("|")
      );
      try {
        if (NS.domain.staffUnreadCount) parts.push("u" + NS.domain.staffUnreadCount());
      } catch (e1) {
        /* not staff */
      }
      try {
        if (NS.domain.pendingReturns) parts.push("r" + NS.domain.pendingReturns().length);
      } catch (e2) {
        /* not staff */
      }
      return parts.join(";");
    } catch (e) {
      return "";
    }
  }

  function deskAlerts() {
    if (!NS.auth || !NS.auth.hasRole || !NS.auth.hasRole("staff")) return;
    if (!NS.ui || !NS.ui.toast) return;
    try {
      if (NS.domain.incomingBookings) {
        var incoming = NS.domain.incomingBookings().length;
        if (lastIncoming >= 0 && incoming > lastIncoming) {
          var add = incoming - lastIncoming;
          NS.ui.toast(add === 1 ? "New booking received." : add + " new bookings.", "ok");
        }
        lastIncoming = incoming;
      }
      if (NS.domain.pendingReturns) {
        var returns = NS.domain.pendingReturns().length;
        if (lastReturns >= 0 && returns > lastReturns) {
          var addR = returns - lastReturns;
          NS.ui.toast(addR === 1 ? "Vehicle return requested." : addR + " return requests.", "ok");
        }
        lastReturns = returns;
      }
    } catch (e3) {
      /* ignore */
    }
  }

  function afterSync(applied) {
    var fp = dataFingerprint();
    if (!applied && fp === lastFingerprint) return;
    var wasStale = fp !== lastFingerprint;
    lastFingerprint = fp;
    if (!wasStale) return;
    deskAlerts();
    try {
      if (NS.ui && NS.ui.mountChrome) NS.ui.mountChrome();
    } catch (e1) {
      /* chrome optional */
    }
    try {
      if (NS.admin && NS.admin.mountNav) NS.admin.mountNav();
    } catch (e2) {
      /* admin nav optional */
    }
    if (typeof NS.pages.onSynced === "function") {
      try {
        NS.pages.onSynced();
      } catch (e3) {
        console.warn("iDrive: live refresh failed", e3);
      }
    }
    try {
      global.dispatchEvent(new CustomEvent("idrive:synced", { detail: { applied: !!applied } }));
    } catch (e4) {
      /* IE-free */
    }
  }

  function pickSyncFn() {
    if (NS.domain && NS.domain.syncDeskFromApi) return NS.domain.syncDeskFromApi;
    if (NS.domain && NS.domain.syncAllFromApi) return NS.domain.syncAllFromApi;
    return null;
  }

  function tick() {
    if (inFlight) return;
    var syncFn = pickSyncFn();
    if (!syncFn) return;
    if (global.document && global.document.hidden) return;
    if (NS.liveSync && NS.liveSync.paused) return;
    inFlight = true;
    var user = NS.auth && NS.auth.current ? NS.auth.current() : null;
    var wantFull =
      user &&
      (user.role === "admin" || user.role === "staff") &&
      NS.domain &&
      NS.domain.syncAllFromApi &&
      fullSyncEvery % 15 === 14;
    fullSyncEvery += 1;
    var run = wantFull ? NS.domain.syncAllFromApi : syncFn;
    run()
      .then(function (applied) {
        if (applied) afterSync(true);
      })
      .catch(function () {
        /* offline / API down — keep last view */
      })
      .then(function () {
        inFlight = false;
      });
  }

  function initDeskCounters() {
    try {
      if (NS.domain.incomingBookings) lastIncoming = NS.domain.incomingBookings().length;
    } catch (e1) {
      lastIncoming = 0;
    }
    try {
      if (NS.domain.pendingReturns) lastReturns = NS.domain.pendingReturns().length;
    } catch (e2) {
      lastReturns = 0;
    }
  }

  function start(opts) {
    opts = opts || {};
    if (timer) return;
    var ms = Math.max(3000, Number(opts.intervalMs) || 10000);
    lastFingerprint = dataFingerprint();
    initDeskCounters();
    timer = setInterval(tick, ms);
    if (global.document) {
      global.document.addEventListener("visibilitychange", function () {
        if (!global.document.hidden) tick();
      });
    }
    global.addEventListener("storage", function (e) {
      if (!e || !e.key || e.key.indexOf("idrive_") !== 0) return;
      lastFingerprint = "";
      afterSync(false);
    });
    setTimeout(tick, 400);
    setTimeout(tick, ms);
  }

  NS.liveSync = {
    start: start,
    tick: tick,
    paused: false
  };
})(window);