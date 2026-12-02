/**
 * Component route map. All pages use data-base="../" (path to frontend/).
 */
(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});

  var MAP = {
    home: "home/index.html",
    fleet: "fleet/fleet.html",
    car: "fleet/car.html",
    about: "info/about.html",
    contact: "info/contact.html",
    login: "auth/login.html",
    forgot: "auth/forgot.html",
    resetPassword: "auth/reset-password.html",
    register: "auth/register.html",
    account: "account/account.html",
    profile: "account/profile.html",
    book: "booking/book.html",
    myBookings: "booking/my-bookings.html",
    bookingDetail: "booking/booking-detail.html",
    payment: "payment/payment.html",
    adminHome: "admin/index.html",
    adminVehicles: "admin/vehicles.html",
    adminBookings: "admin/bookings.html",
    adminCustomers: "admin/customers.html",
    adminReports: "admin/reports.html",
    adminActivityLog: "admin/activity-log.html",
    adminDrivers: "admin/drivers.html",
    adminFleetOps: "admin/fleet-ops.html",
    adminPredictiveMaintenance: "admin/predictive-maintenance.html",
    adminPayments: "admin/payments.html",
    adminInbox: "admin/inbox.html",
    driverHome: "driver/index.html",
    contractPrint: "contract/print.html"
  };

  /* Bump when HTML shell scripts change — defeats stale browser HTML cache after login. */
  var HTML_CB = "20261128bl";

  function base() {
    return document.body.getAttribute("data-base") || "../";
  }

  function withCacheBust(url) {
    if (!url || /(?:\?|&)cb=/.test(url)) return url;
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "cb=" + HTML_CB;
  }

  function href(key, query) {
    var path = MAP[key];
    if (!path) throw new Error("Unknown route: " + key);
    var q = query || "";
    if (q && q.charAt(0) !== "?" && q.charAt(0) !== "&") q = "?" + q;
    if (q && q.charAt(0) === "&") q = "?" + q.slice(1);
    return withCacheBust(base() + path + q);
  }

  function isSafeNext(value) {
    return typeof value === "string" && /^[a-z]+\/[a-z0-9\-]+\.html$/i.test(value);
  }

  NS.routes = {
    MAP: MAP,
    base: base,
    href: href,
    withCacheBust: withCacheBust,
    htmlCacheBust: HTML_CB,
    isSafeNext: isSafeNext
  };
})(window);
