(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});

  function clickTarget(e) {
    if (!e || !e.target) return null;
    var t = e.target;
    if (t.nodeType === 1 && t.closest) return t;
    return t.parentElement && t.parentElement.closest ? t.parentElement : null;
  }

  function peso(n) {
    return "₱" + Number(n || 0).toLocaleString("en-PH");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    var d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
    return d.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  }

  function fmtDateTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function qs(name) {
    var params = new URLSearchParams(location.search);
    return params.get(name);
  }

  var ACTION_ICON_V = "20261128bh";

  function actionIconPath(file) {
    var base = NS.routes.base() + "shared/img/icons/";
    if (!file) return base;
    if (file.indexOf("?") >= 0) return base + file;
    return base + file + "?v=" + ACTION_ICON_V;
  }

  function normalizeActionVariant(variant) {
    if (variant === "btn-reject") return "btn-cancel";
    return variant || "btn-ghost";
  }

  /** Maps button label text to shared cancel / dismiss / back styling and icon. */
  function actionButtonMeta(label, role) {
    role = role || "negative";
    var L = String(label || "").trim().toLowerCase();
    if (L === "back" || L === "keep booking") {
      return { className: "btn-ghost", src: actionIconPath("nav-back.png") };
    }
    if (role === "negative") {
      if (L === "close") {
        return { className: "btn-ghost", src: actionIconPath("close-contract.png") };
      }
      if (/^(no|not yet|cancel|reject)$/.test(L) || L.indexOf("cancel") >= 0) {
        return { className: "btn-cancel", src: actionIconPath("cancel-trip.png") };
      }
      return { className: "btn-cancel", src: actionIconPath("cancel-trip.png") };
    }
    return { className: "btn-gold", src: actionIconPath("approve.png") };
  }

  function iconAction(opts) {
    opts = opts || {};
    var tag = opts.tag || "button";
    var variant = normalizeActionVariant(opts.className);
    var extra = opts.extraClass ? " " + opts.extraClass : "";
    var cls = "btn btn-desk-action " + variant + extra;
    var html = "<" + tag + ' class="' + cls + '"';
    if (tag === "button") html += ' type="' + (opts.type || "button") + '"';
    if (opts.href) html += ' href="' + opts.href + '"';
    if (opts.id) html += ' id="' + opts.id + '"';
    if (opts.attrs) html += " " + opts.attrs;
    if (opts.disabled) html += ' disabled aria-disabled="true"';
    html +=
      ' aria-label="' +
      NS.security.escapeHtml(opts.label || "") +
      '" title="' +
      NS.security.escapeHtml(opts.title || opts.label || "") +
      '">';
    if (opts.src) {
      var imgExtra = opts.iconClass || opts.imgClass;
      html +=
        '<img class="btn-desk-action-icon' +
        (imgExtra ? " " + imgExtra : "") +
        '" src="' +
        opts.src +
        '" alt="" width="' +
        (opts.iconSize || 16) +
        '" height="' +
        (opts.iconSize || 16) +
        '" decoding="async">';
    } else if (opts.svg) {
      html += opts.svg;
    }
    html +=
      '<span class="btn-desk-action-label">' +
      NS.security.escapeHtml(opts.label || "") +
      "</span></" +
      tag +
      ">";
    return html;
  }

  function toast(message, type) {
    var host = document.getElementById("toast-host");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "toast-card toast-" + (type || "info");
    el.textContent = message;
    host.appendChild(el);
    setTimeout(function () {
      el.classList.add("out");
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 280);
    }, 3200);
  }

  function askYesNo(message, options) {
    options = options || {};
    var title = options.title || "Confirm";
    var yesLabel = options.yes || "Yes";
    var noLabel = options.no || "No";

    return new Promise(function (resolve) {
      var existing = document.getElementById("confirm-overlay");
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var overlay = document.createElement("div");
      overlay.id = "confirm-overlay";
      overlay.className = "confirm-overlay";
      overlay.innerHTML =
        '<div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title">' +
        '<p class="eyebrow" id="confirm-title">' +
        NS.security.escapeHtml(title) +
        "</p>" +
        "<h3>" +
        NS.security.escapeHtml(message) +
        "</h3>" +
        (options.image && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(options.image)
          ? '<img class="confirm-image" alt="New photo preview" src="' + options.image.replace(/"/g, "") + '">'
          : "") +
        '<div class="confirm-actions">' +
        iconAction({
          className: actionButtonMeta(noLabel, "negative").className,
          src: actionButtonMeta(noLabel, "negative").src,
          label: noLabel,
          attrs: 'data-answer="no"'
        }) +
        iconAction({
          className: actionButtonMeta(yesLabel, "positive").className,
          src: actionButtonMeta(yesLabel, "positive").src,
          label: yesLabel,
          attrs: 'data-answer="yes"'
        }) +
        "</div></div>";

      function close(answer) {
        document.removeEventListener("keydown", onKey);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(!!answer);
      }

      function onKey(e) {
        if (e.key === "Escape") close(false);
        if (e.key === "Enter") close(true);
      }

      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) close(false);
        var answer = e.target.getAttribute("data-answer");
        if (answer === "yes") close(true);
        if (answer === "no") close(false);
      });

      document.addEventListener("keydown", onKey);
      document.body.appendChild(overlay);
      var yesBtn = overlay.querySelector('[data-answer="yes"]');
      if (yesBtn) yesBtn.focus();
    });
  }

  /** Modal form used by Admin / Staff to label a customer Bad Renter. Returns the reason or null. */
  function askBadRenterReason(customer, options) {
    options = options || {};
    var name =
      customer && (customer.firstName || customer.lastName)
        ? String(customer.firstName || "") + " " + String(customer.lastName || "")
        : "this renter";
    name = name.trim();
    var prior = (customer && customer.badRenterReason) || "";

    return new Promise(function (resolve) {
      var existing = document.getElementById("bad-renter-overlay");
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var overlay = document.createElement("div");
      overlay.id = "bad-renter-overlay";
      overlay.className = "password-modal";
      overlay.innerHTML =
        '<form class="password-dialog bad-renter-dialog" role="dialog" aria-modal="true" aria-labelledby="bad-renter-title" novalidate>' +
        '<div class="password-dialog-head">' +
        "<div>" +
        '<p class="eyebrow">Desk action</p>' +
        '<h2 id="bad-renter-title">Label Bad Renter</h2>' +
        "</div>" +
        iconAction({
          className: "btn-ghost",
          label: "Close",
          src: actionIconPath("close-contract.png"),
          attrs: 'data-bad-close type="button"'
        }) +
        "</div>" +
        "<p>You are labeling <strong>" +
        NS.security.escapeHtml(name) +
        "</strong>. Write the reason below. It is sent to their Inbox.</p>" +
        '<label class="field">Reason' +
        '<textarea class="form-control" name="reason" id="bad-renter-reason" rows="4" maxlength="400" required ' +
        'placeholder="Example: Damaged the vehicle and refused the repair invoice.">' +
        NS.security.escapeHtml(prior) +
        "</textarea>" +
        '<span class="fineprint" id="bad-renter-hint">8–400 characters. Be specific enough for the renter and for desk records.</span>' +
        '<p class="field-error" id="bad-renter-error" hidden></p>' +
        "</label>" +
        '<div class="btn-row">' +
        '<button class="btn btn-gold" type="submit">Label Bad Renter</button>' +
        "</div></form>";

      var form = overlay.querySelector("form");
      var reasonEl = overlay.querySelector("#bad-renter-reason");
      var errEl = overlay.querySelector("#bad-renter-error");
      var hintEl = overlay.querySelector("#bad-renter-hint");
      var settled = false;

      function setError(msg) {
        if (!errEl) return;
        if (msg) {
          errEl.hidden = false;
          errEl.textContent = msg;
        } else {
          errEl.hidden = true;
          errEl.textContent = "";
        }
      }

      function updateCount() {
        if (!hintEl || !reasonEl) return;
        var n = reasonEl.value.trim().length;
        hintEl.textContent =
          n +
          " / 400 characters. Need at least 8. This reason is sent to their Inbox.";
      }

      function close(value) {
        if (settled) return;
        settled = true;
        document.removeEventListener("keydown", onKey);
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(value == null ? null : value);
      }

      function onKey(e) {
        if (e.key === "Escape") close(null);
      }

      overlay.addEventListener("click", function (e) {
        if (e.target === overlay || e.target.closest("[data-bad-close]")) close(null);
      });

      if (reasonEl) {
        reasonEl.addEventListener("input", function () {
          setError("");
          updateCount();
        });
        updateCount();
      }

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var reason = reasonEl ? reasonEl.value.trim() : "";
        if (reason.length < 8) {
          setError("Write why this renter is being labeled (at least 8 characters).");
          if (reasonEl) reasonEl.focus();
          return;
        }
        if (reason.length > 400) {
          setError("Keep the reason to 400 characters or fewer.");
          if (reasonEl) reasonEl.focus();
          return;
        }
        close(reason);
      });

      document.addEventListener("keydown", onKey);
      document.body.appendChild(overlay);
      if (reasonEl) {
        reasonEl.focus();
        reasonEl.setSelectionRange(reasonEl.value.length, reasonEl.value.length);
      }
    });
  }

  function logoUrl() {
    return NS.routes.base() + "shared/img/logo.jpg";
  }

  function brandLogo(options) {
    options = options || {};
    var cls = "brand-logo" + (options.compact ? " brand-logo-compact" : "");
    return (
      '<img class="' +
      cls +
      '" src="' +
      logoUrl() +
      '" alt="idriveCDO Car Rental Services" width="160" height="72">'
    );
  }

  function logoSvg() {
    return brandLogo();
  }

  function navLink(href, label, page) {
    var current = document.body.getAttribute("data-page");
    var cls = current === page ? " active" : "";
    return '<a class="nav-link' + cls + '" href="' + href + '">' + label + "</a>";
  }

  function defaultBackHref() {
    var me = NS.auth.current();
    var page = document.body.getAttribute("data-page") || "";
    if (me && me.role === "driver") return NS.routes.href("driverHome");
    if (me && NS.auth.hasRole("staff")) return NS.routes.href("adminHome");
    if (page === "car" || page === "book") return NS.routes.href("fleet");
    if (page === "bookingDetail" || page === "payment") return NS.routes.href("myBookings");
    if (page === "profile") return NS.routes.href("account");
    if (page === "login" || page === "register" || page === "forgot") return NS.routes.href("home");
    if (page === "resetPassword") return NS.routes.href("forgot");
    return NS.routes.href("home");
  }

  function backButtonHtml() {
    var page = document.body.getAttribute("data-page") || "";
    if (page === "home" || page === "adminHome" || page === "driverHome") return "";
    return iconAction({
      className: "btn-ghost",
      extraClass: "nav-back",
      id: "nav-back-btn",
      src: actionIconPath("nav-back.png"),
      label: "Back",
      title: "Back",
      attrs: 'aria-label="Go back"'
    });
  }

  function logoutButtonHtml() {
    return iconAction({
      className: "btn-ghost",
      extraClass: "nav-logout",
      id: "logout-btn",
      src: actionIconPath("sign-out.png"),
      label: "Sign out",
      title: "Sign out",
      attrs: 'aria-label="Sign out"'
    });
  }

  /*
   * In-app page trail (per tab). The Back button walks this instead of browser history so it never
   * lands on a login/register page that bounces forward again, or on pages left behind by a redirect.
   */
  var NAV_KEY = "idrive_navTrail";
  var NAV_MAX = 30;
  var NAV_SKIP = /\/auth\/(login|register)\.html/;

  function currentPath() {
    return location.pathname + location.search;
  }

  function readTrail() {
    try {
      var list = JSON.parse(sessionStorage.getItem(NAV_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function writeTrail(list) {
    try {
      sessionStorage.setItem(NAV_KEY, JSON.stringify(list.slice(-NAV_MAX)));
    } catch (e) {
      /* Back falls back to the default page */
    }
  }

  function clearTrail() {
    try {
      sessionStorage.removeItem(NAV_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  function trackPage() {
    var cur = currentPath();
    var list = readTrail();
    if (list[list.length - 1] === cur) return;
    if (list[list.length - 2] === cur) list.pop();
    else list.push(cur);
    writeTrail(list);
  }

  function goBack() {
    var cur = currentPath();
    var list = readTrail();
    while (list.length && list[list.length - 1] === cur) list.pop();
    while (list.length && NAV_SKIP.test(list[list.length - 1])) list.pop();
    var target = list.length ? list[list.length - 1] : null;
    writeTrail(list);
    location.href = target || defaultBackHref();
  }

  function bindNavChrome() {
    var toggle = document.getElementById("nav-toggle");
    var siteNav = document.getElementById("site-nav");
    if (toggle && siteNav) {
      toggle.addEventListener("click", function () {
        siteNav.classList.toggle("open");
      });
    }
    var logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        /* Let the server end the session before the page goes away (it gives up after a few seconds). */
        if (NS.loading && NS.loading.showSigningOut) NS.loading.showSigningOut();
        else if (NS.loading && NS.loading.show) NS.loading.show("Signing out");
        function leave() {
          clearTrail();
          location.href = NS.routes.href("home");
        }
        var done = NS.auth.logout();
        if (done && done.then) done.then(leave, leave);
        else leave();
      });
    }
    var backBtn = document.getElementById("nav-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", goBack);
    }
  }

  function mountCustomerChrome(me) {
    document.body.classList.remove("desk-mode");
    document.body.classList.add("site-mode");
    var nav = document.getElementById("app-nav");
    if (nav) {
      var account = me
        ? '<div class="nav-user">' +
          '<a class="nav-account" href="' +
          NS.routes.href("account") +
          '">' +
          avatarHtml(me, "sm") +
          "<span>" +
          NS.security.escapeHtml(me.firstName) +
          "</span></a>" +
          logoutButtonHtml() +
          "</div>"
        : '<div class="nav-user">' +
          '<a class="btn btn-sm btn-ghost" href="' +
          NS.routes.href("login") +
          '">Log in</a>' +
          '<a class="btn btn-sm btn-gold" href="' +
          NS.routes.href("register") +
          '">Register</a>' +
          "</div>";

      nav.innerHTML =
        '<header class="site-header">' +
        '<div class="header-lead">' +
        backButtonHtml() +
        '<a class="brand brand-with-logo" href="' +
        NS.routes.href("home") +
        '" aria-label="idriveCDO home">' +
        brandLogo() +
        "</a></div>" +
        '<button class="nav-toggle" id="nav-toggle" type="button" aria-label="Menu">Menu</button>' +
        '<nav class="site-nav" id="site-nav">' +
        navLink(NS.routes.href("home"), "Home", "home") +
        navLink(NS.routes.href("fleet"), "Cars", "fleet") +
        navLink(NS.routes.href("myBookings"), "Bookings", "bookings") +
        navLink(NS.routes.href("contact"), "Contact", "contact") +
        '<a class="nav-phone" href="tel:09269864450">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>' +
        "0926 986 4450</a>" +
        account +
        "</nav></header>";
      bindNavChrome();
    }

    var footer = document.getElementById("app-footer");
    if (footer) {
      footer.innerHTML =
        '<footer class="site-footer">' +
        '<div class="sf-row sf-main">' +
        '<div class="sf-brand-block">' +
        '<a class="brand brand-with-logo" href="' +
        NS.routes.href("home") +
        '" aria-label="idriveCDO home">' +
        brandLogo() +
        "</a>" +
        '<div class="sf-contact">' +
        '<a class="sf-phone" href="tel:09269864450">0926 986 4450</a>' +
        '<a class="btn btn-gold btn-sm" data-book="1" href="' +
        NS.routes.href("fleet") +
        '">Book Now</a>' +
        "</div>" +
        "</div>" +
        '<nav class="sf-links">' +
        '<a href="' + NS.routes.href("fleet") + '">Cars</a>' +
        '<a href="' + NS.routes.href("myBookings") + '">Bookings</a>' +
        '<a href="' + NS.routes.href("about") + '">About</a>' +
        '<a href="' + NS.routes.href("contact") + '">Contact</a>' +
        '<button type="button" class="sf-contract" data-contract-open>Car Rental Contract</button>' +
        "</nav>" +
        "</div>" +
        '<div class="sf-bottom">' +
        "<p>Capistrano Montalvan Streets, Cagayan de Oro, Philippines, 9000</p>" +
        '<div class="sf-social">' +
        '<a href="#" aria-label="Facebook"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H8v4h2v8h4v-8h3l1-4h-4V8z"/></svg></a>' +
        '<a href="#" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></a>' +
        '<a href="#" aria-label="Messenger"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.5 2 2 6.1 2 11.3c0 2.9 1.4 5.5 3.7 7.2V22l3.4-1.9c.9.3 1.9.4 2.9.4 5.5 0 10-4.1 10-9.2S17.5 2 12 2zm1 12.4-2.5-2.7-4.9 2.7 5.4-5.8 2.6 2.7 4.8-2.7-5.4 5.8z"/></svg></a>' +
        "</div></div>" +
        "</footer>";
    }
  }

  function mountDeskChrome(me) {
    document.body.classList.remove("site-mode");
    document.body.classList.add("desk-mode");
    var roleLabel = me.role === "admin" ? "Admin" : "Rental-Incharge";
    var nav = document.getElementById("app-nav");
    if (nav) {
      nav.innerHTML =
        '<header class="desk-header">' +
        '<div class="header-lead">' +
        backButtonHtml() +
        '<a class="brand desk-brand brand-with-logo" href="' +
        NS.routes.href("adminHome") +
        '" aria-label="idriveCDO Desk">' +
        brandLogo({ compact: true }) +
        "<span class=\"brand-workspace\">Desk<span class=\"brand-sub\">Workspace</span></span></a></div>" +
        '<div class="desk-header-right">' +
        '<button class="nav-toggle" id="nav-toggle" type="button" aria-label="Menu">Menu</button>' +
        "</div>" +
        '<nav class="desk-nav" id="site-nav">' +
        '<div class="nav-user">' +
        '<span class="role-pill">' +
        roleLabel +
        "</span>" +
        '<a class="nav-link" href="' +
        NS.routes.href("home") +
        '">Guest site</a>' +
        logoutButtonHtml() +
        "</div></nav></header>";
      bindNavChrome();
    }

    var footer = document.getElementById("app-footer");
    if (footer) {
      footer.innerHTML =
        '<footer class="desk-footer">' +
        '<p><strong>iDrive Desk</strong> · Admin / Rental-Incharge console for bookings, fleet, drivers, and payments. ' +
        '<button type="button" class="sf-contract" data-contract-open>Car Rental Contract</button></p>' +
        "<p>Signed in as " +
        NS.security.escapeHtml(me.firstName + " " + me.lastName) +
        " · " +
        NS.security.escapeHtml(me.email) +
        "</p></footer>";
    }
  }

  function mountDriverChrome(me) {
    document.body.classList.remove("site-mode");
    document.body.classList.add("desk-mode");
    var nav = document.getElementById("app-nav");
    if (nav) {
      nav.innerHTML =
        '<header class="desk-header">' +
        '<div class="header-lead">' +
        backButtonHtml() +
        '<a class="brand desk-brand brand-with-logo" href="' +
        NS.routes.href("driverHome") +
        '" aria-label="idriveCDO Driver">' +
        brandLogo({ compact: true }) +
        "<span class=\"brand-workspace\">Driver<span class=\"brand-sub\">Workspace</span></span></a></div>" +
        '<button class="nav-toggle" id="nav-toggle" type="button" aria-label="Menu">Menu</button>' +
        '<nav class="desk-nav" id="site-nav">' +
        navLink(NS.routes.href("driverHome"), "My trips", "driverHome") +
        '<div class="nav-user">' +
        '<span class="role-pill">' +
        NS.security.escapeHtml(me.firstName || "Driver") +
        "</span>" +
        logoutButtonHtml() +
        "</div></nav></header>";
      bindNavChrome();
    }

    var footer = document.getElementById("app-footer");
    if (footer) {
      footer.innerHTML =
        '<footer class="desk-footer">' +
        "<p><strong>iDrive Driver</strong> · Assigned trips, fuel logs, and trip status only.</p>" +
        "<p>Signed in as " +
        NS.security.escapeHtml(me.firstName + " " + me.lastName) +
        " · " +
        NS.security.escapeHtml(me.email) +
        "</p></footer>";
    }
  }

  function mountChrome() {
    trackPage();
    var me = NS.auth.current();
    if (me && me.role === "driver") mountDriverChrome(me);
    else if (me && NS.auth.hasRole("staff")) mountDeskChrome(me);
    else mountCustomerChrome(me);
    markRequired(document);
    bindTerms();
    bindGuestBooking();
  }

  function markRequired(root) {
    (root || document).querySelectorAll("label").forEach(function (label) {
      if (label.querySelector(".req-star")) return;
      var control = label.querySelector("input, select, textarea");
      if (!control || !control.required || control.type === "hidden" || control.type === "radio") return;
      var star = document.createElement("span");
      star.className = "req-star";
      star.textContent = "*";
      star.setAttribute("aria-hidden", "true");
      var text = null;
      for (var i = 0; i < label.childNodes.length; i++) {
        if (label.childNodes[i].nodeType === 3 && String(label.childNodes[i].textContent || "").trim()) {
          text = label.childNodes[i];
          break;
        }
      }
      if (text) {
        /* One inline row so a column-flex label cannot drop the * onto the next line. */
        var wrap = document.createElement("span");
        wrap.className = "req-label";
        wrap.appendChild(document.createTextNode(String(text.textContent || "").trim()));
        wrap.appendChild(star);
        label.insertBefore(wrap, text);
        text.remove();
      } else if (label.querySelector("span")) {
        label.querySelector("span").appendChild(star);
      } else {
        label.insertBefore(star, label.firstChild);
      }
    });
  }

  function statusLabel(status) {
    var labels = {
      pending: "Pending",
      confirmed: "Approved",
      ongoing: "Ongoing",
      completed: "Completed",
      cancelled: "Cancelled",
      rejected: "Rejected",
      return_requested: "Return Requested",
      on_call: "On Call",
      regular: "Regular",
      check_first: "Check First",
      bad_renter: "Bad Renter",
      paid: "Paid",
      unpaid: "Unpaid"
    };
    if (labels[status]) return labels[status];
    var raw = String(status || "").replace(/_/g, " ");
    if (!raw) return "";
    return raw.replace(/\b[a-z]/g, function (letter) {
      return letter.toUpperCase();
    });
  }

  function statusBadge(status) {
    var label = statusLabel(status);
    return (
      '<span class="badge badge-' +
      NS.security.escapeHtml(status) +
      '">' +
      NS.security.escapeHtml(label) +
      "</span>"
    );
  }

  function starsDisplay(average, count, options) {
    options = options || {};
    var avg = Number(average) || 0;
    var n = Number(count) || 0;
    if (!n && !options.force) return '<span class="rating-summary muted">No ratings yet</span>';
    var full = Math.round(avg);
    var glyphs = "";
    for (var i = 1; i <= 5; i++) {
      glyphs += '<span class="star' + (i <= full ? " on" : "") + '" aria-hidden="true">★</span>';
    }
    if (options.compact) {
      return '<span class="rating-summary" title="' + avg.toFixed(1) + ' of 5">' + glyphs + "</span>";
    }
    return (
      '<span class="rating-summary" title="' +
      avg.toFixed(1) +
      ' of 5">' +
      glyphs +
      " <strong>" +
      avg.toFixed(1) +
      "</strong> · " +
      n +
      (n === 1 ? " rating" : " ratings") +
      "</span>"
    );
  }

  function vehicleCard(v, options) {
    options = options || {};
    var query = options.query || "";
    var link = NS.routes.href("car", "?id=" + encodeURIComponent(v.id) + (query ? "&" + query.replace(/^\?/, "") : ""));
    var bookLink = NS.routes.href(
      "book",
      "?vehicle=" + encodeURIComponent(v.id) + (query ? "&" + query.replace(/^\?/, "") : "")
    );
    var state = options.availability || (options.dateAvailable !== false && v.status === "available" ? "available" : "");
    var free = state === "available";
    var chipLabel = { available: "Available", reserved: "Reserved", maintenance: "Under maintenance" }[state] || "Unavailable";
    var rating = NS.domain.vehicleRatingSummary ? NS.domain.vehicleRatingSummary(v.id) : { average: 0, count: 0 };
    return (
      '<article class="vehicle-card' +
      (free ? " is-available" : " is-busy") +
      '">' +
      '<a class="vehicle-photo" href="' +
      link +
      '">' +
      '<img src="' +
      NS.security.escapeHtml(v.image) +
      '" alt="' +
      NS.security.escapeHtml(v.name) +
      '">' +
      '<span class="avail-chip' +
      (free ? "" : " avail-busy" + (state ? " avail-" + state : "")) +
      '">' +
      chipLabel +
      "</span>" +
      "</a>" +
      '<div class="vehicle-body">' +
      '<p class="eyebrow">' +
      NS.security.escapeHtml(v.type) +
      " · " +
      NS.security.escapeHtml(v.transmission) +
      "</p>" +
      "<h3>" +
      NS.security.escapeHtml(v.name) +
      "</h3>" +
      (rating.count ? '<p class="card-rating">' + starsDisplay(rating.average, rating.count) + "</p>" : "") +
      '<ul class="mini-specs"><li>' +
      v.seats +
      " seats</li><li>" +
      v.luggage +
      " bags</li><li>" +
      NS.security.escapeHtml(v.fuel) +
      "</li></ul>" +
      (state === "reserved" && options.reservedUntil
        ? '<p class="fineprint avail-note">Reserved until ' + fmtDate(options.reservedUntil) + "</p>"
        : state === "maintenance"
        ? '<p class="fineprint avail-note">In the shop, back soon</p>'
        : "") +
      '<div class="vehicle-cta"><strong>' +
      (v.dailyRate ? peso(v.dailyRate) + "<span>/day</span>" : "Rate on request") +
      "</strong>" +
      (free && v.dailyRate
        ? '<span class="vehicle-cta-actions">' +
          '<a class="btn btn-ghost" href="' +
          bookLink +
          (bookLink.indexOf("?") >= 0 ? "&" : "?") +
          'reserve=1">Reserve</a>' +
          '<a class="btn btn-gold" href="' +
          bookLink +
          '">Book Now</a></span>'
        : '<a class="btn btn-ghost" href="' + link + '">View</a>') +

      "</div></div></article>"
    );
  }

  function bindCsrf(form) {
    var input = form.querySelector('input[name="csrf"]');
    if (!input) {
      input = document.createElement("input");
      input.type = "hidden";
      input.name = "csrf";
      form.appendChild(input);
    }
    input.value = NS.security.getCsrf();
  }

  function fieldError(input, message) {
    var wrap = input.closest(".field") || input.parentNode;
    var err = wrap.querySelector(".field-error");
    if (!err) {
      err = document.createElement("p");
      err.className = "field-error";
      wrap.appendChild(err);
    }
    err.textContent = message || "";
    input.classList.toggle("is-invalid", !!message);
  }

  var PHONE_TAKEN = "This mobile number is already registered.";
  var PHONE_INVALID = "Use a Philippine mobile number (09XXXXXXXXX).";
  var EMAIL_TAKEN = "This email is already registered.";

  function syncAccountSubmitButton(button, form) {
    if (!button) return;
    var host = form || button.form || (button.closest && button.closest("form"));
    if (!host) {
      button.disabled = false;
      return;
    }
    var phoneBlocked = !!host.querySelector('[data-phone-blocked="1"]');
    var emailBlocked = !!host.querySelector('[data-email-blocked="1"]');
    button.disabled = phoneBlocked || emailBlocked;
  }

  /**
   * Live check for an account mobile. Disables the submit button while the number
   * is invalid or already registered. The signed-in user's own number is allowed.
   */
  function bindAccountPhone(input, options) {
    if (!input || input.getAttribute("data-phone-bound") === "1") return;
    input.setAttribute("data-phone-bound", "1");
    options = options || {};
    var button = options.button || null;
    var timer = null;
    var lastNational = "";
    var lastOutcome = null;

    function ownCanon() {
      var raw = options.ownPhone ? options.ownPhone() : "";
      return NS.validation.canonicalPhone(raw || "");
    }

    function setBlocked(blocked) {
      input.setAttribute("data-phone-blocked", blocked ? "1" : "0");
      syncAccountSubmitButton(button, input.form);
    }

    function applyOutcome(outcome) {
      if (outcome && outcome.taken) {
        fieldError(input, PHONE_TAKEN);
        setBlocked(true);
        return;
      }
      if (outcome && outcome.error) {
        fieldError(input, outcome.error);
        setBlocked(true);
        return;
      }
      fieldError(input, "");
      setBlocked(false);
    }

    function run() {
      var raw = input.value;
      var canon = NS.validation.canonicalPhone(raw);
      if (!String(raw || "").trim()) {
        lastNational = "";
        lastOutcome = null;
        fieldError(input, "");
        setBlocked(false);
        return;
      }
      if (!canon) {
        lastNational = "";
        lastOutcome = null;
        fieldError(input, PHONE_INVALID);
        setBlocked(true);
        return;
      }
      if (ownCanon() && ownCanon() === canon) {
        lastNational = "";
        lastOutcome = null;
        fieldError(input, "");
        setBlocked(false);
        return;
      }
      var local = NS.auth && NS.auth.phoneOwner ? NS.auth.phoneOwner(canon, options.userId || "") : null;
      if (local) {
        lastNational = "";
        lastOutcome = null;
        fieldError(input, PHONE_TAKEN);
        setBlocked(true);
        return;
      }
      if (!NS.api || !NS.api.post) {
        fieldError(input, "");
        setBlocked(false);
        return;
      }
      var national = NS.validation.normalizePhone(canon);
      if (lastNational === national && lastOutcome) {
        applyOutcome(lastOutcome);
        return;
      }
      setBlocked(true);
      var seq = String(Number(input.getAttribute("data-phone-seq") || "0") + 1);
      input.setAttribute("data-phone-seq", seq);
      var phoneBody = { phone: canon };
      if (options.exceptApiId != null) phoneBody.except_user_id = options.exceptApiId;
      else if (options.userId) {
        var phoneOwnerRow = NS.store.get("users", []).filter(function (u) { return u.id === options.userId; })[0];
        if (phoneOwnerRow && phoneOwnerRow.apiId != null) phoneBody.except_user_id = phoneOwnerRow.apiId;
      }
      NS.api.post("/users/phone-available", phoneBody).then(function (res) {
        if (input.getAttribute("data-phone-seq") !== seq) return;
        if (ownCanon() === canon) {
          lastNational = "";
          lastOutcome = null;
          fieldError(input, "");
          setBlocked(false);
          return;
        }
        lastNational = national;
        lastOutcome = { taken: !!(res && res.taken) };
        applyOutcome(lastOutcome);
      }).catch(function (err) {
        if (input.getAttribute("data-phone-seq") !== seq) return;
        lastNational = national;
        lastOutcome = {
          error: NS.auth && NS.auth.phoneCheckError
            ? NS.auth.phoneCheckError(err)
            : (err && err.message) || "Could not check that mobile number."
        };
        applyOutcome(lastOutcome);
      });
    }

    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(run, 400);
    });
    input.addEventListener("blur", function () {
      clearTimeout(timer);
      run();
    });
  }

  /**
   * Live check for an account email. Disables the submit button while the address
   * is invalid or already registered. The signed-in user's own email is allowed.
   */
  function bindAccountEmail(input, options) {
    if (!input || input.getAttribute("data-email-bound") === "1") return;
    input.setAttribute("data-email-bound", "1");
    options = options || {};
    var button = options.button || null;
    var timer = null;
    var lastEmail = "";
    var lastOutcome = null;

    function ownEmail() {
      return NS.security.sanitizeEmail(options.ownEmail ? options.ownEmail() : "");
    }

    function setBlocked(blocked) {
      input.setAttribute("data-email-blocked", blocked ? "1" : "0");
      syncAccountSubmitButton(button, input.form);
    }

    function applyOutcome(outcome) {
      if (outcome && outcome.taken) {
        fieldError(input, EMAIL_TAKEN);
        setBlocked(true);
        return;
      }
      if (outcome && outcome.error) {
        fieldError(input, outcome.error);
        setBlocked(true);
        return;
      }
      fieldError(input, "");
      setBlocked(false);
    }

    function run() {
      var cleaned = NS.security.sanitizeEmail(input.value || "");
      if (!String(input.value || "").trim()) {
        lastEmail = "";
        lastOutcome = null;
        fieldError(input, "");
        setBlocked(false);
        return;
      }
      if (!NS.validation.email(cleaned)) {
        lastEmail = "";
        lastOutcome = null;
        fieldError(input, "Enter a valid email address.");
        setBlocked(true);
        return;
      }
      if (ownEmail() && ownEmail() === cleaned) {
        lastEmail = "";
        lastOutcome = null;
        fieldError(input, "");
        setBlocked(false);
        return;
      }
      var local = NS.auth && NS.auth.emailOwner ? NS.auth.emailOwner(cleaned, options.userId || "") : null;
      if (local) {
        lastEmail = "";
        lastOutcome = null;
        fieldError(input, EMAIL_TAKEN);
        setBlocked(true);
        return;
      }
      if (!NS.api || !NS.api.post) {
        fieldError(input, "");
        setBlocked(false);
        return;
      }
      if (lastEmail === cleaned && lastOutcome) {
        applyOutcome(lastOutcome);
        return;
      }
      setBlocked(true);
      var seq = String(Number(input.getAttribute("data-email-seq") || "0") + 1);
      input.setAttribute("data-email-seq", seq);
      var body = { email: cleaned };
      if (options.exceptApiId != null) body.except_user_id = options.exceptApiId;
      else if (options.userId && NS.auth && NS.auth.userById) {
        var owner = NS.store.get("users", []).filter(function (u) { return u.id === options.userId; })[0];
        if (owner && owner.apiId != null) body.except_user_id = owner.apiId;
      }
      NS.api.post("/users/email-available", body).then(function (res) {
        if (input.getAttribute("data-email-seq") !== seq) return;
        if (ownEmail() === cleaned) {
          lastEmail = "";
          lastOutcome = null;
          fieldError(input, "");
          setBlocked(false);
          return;
        }
        lastEmail = cleaned;
        lastOutcome = { taken: !!(res && res.taken) };
        applyOutcome(lastOutcome);
      }).catch(function (err) {
        if (input.getAttribute("data-email-seq") !== seq) return;
        if (err && (err.status === 404 || err.status === 405)) {
          lastEmail = cleaned;
          lastOutcome = { taken: false };
          applyOutcome(lastOutcome);
          return;
        }
        lastEmail = cleaned;
        lastOutcome = {
          error: (err && err.message) || "Could not check that email."
        };
        applyOutcome(lastOutcome);
      });
    }

    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(run, 400);
    });
    input.addEventListener("blur", function () {
      clearTimeout(timer);
      run();
    });
  }

  function clearErrors(form) {
    var errs = form.querySelectorAll(".field-error");
    for (var i = 0; i < errs.length; i++) errs[i].textContent = "";
    var bad = form.querySelectorAll(".is-invalid");
    for (var j = 0; j < bad.length; j++) bad[j].classList.remove("is-invalid");
  }

  function avatarInitials(user) {
    var a = ((user && user.firstName) || "").charAt(0);
    var b = ((user && user.lastName) || "").charAt(0);
    return (a + b).toUpperCase() || "?";
  }

  function avatarSrc(user) {
    var src = user && user.avatar ? String(user.avatar) : "";
    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(src)) return src;
    if (/^https:\/\//i.test(src)) return src;
    return "";
  }

  function avatarHtml(user, size) {
    var cls = "avatar" + (size ? " avatar-" + size : "");
    var src = avatarSrc(user);
    if (src) {
      var safeSrc = String(src)
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;");
      return '<span class="' + cls + '"><img src="' + safeSrc + '" alt=""></span>';
    }
    return '<span class="' + cls + ' avatar-fallback">' + NS.security.escapeHtml(avatarInitials(user)) + "</span>";
  }

  function readImageAsAvatar(file, done) {
    readImageFile(file, done, { maxSide: 320, maxBytes: 320000, label: "Profile image" });
  }

  function readLicensePhoto(file, done) {
    readImageFile(file, done, { maxSide: 960, maxBytes: 700000, label: "License photo" });
  }

  function readIdPhoto(file, done) {
    readImageFile(file, done, { maxSide: 960, maxBytes: 700000, label: "ID photo" });
  }

  function readImageFile(file, done, options) {
    options = options || {};
    var maxSide = options.maxSide || 320;
    var maxBytes = options.maxBytes || 320000;
    var label = options.label || "Photo";
    if (!file) {
      done(new Error("Choose a photo first."), null);
      return;
    }
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      done(new Error("Use a JPG, PNG, or WebP photo."), null);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      done(new Error(label + " must be under 8 MB."), null);
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () {
      done(new Error("Could not read that photo."), null);
    };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () {
        done(new Error("That file is not a usable image."), null);
      };
      img.onload = function () {
        var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        var dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        }
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.55);
        }
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.4);
        }
        done(null, dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  var EYE_OPEN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 10.6a3 3 0 004.2 4.2"/><path d="M9.9 5.1A10.8 10.8 0 0112 5c6.5 0 10 7 10 7a18.5 18.5 0 01-3.2 4.4"/><path d="M6.1 6.1C3.8 7.8 2 12 2 12s3.5 7 10 7a10.7 10.7 0 004.1-.8"/></svg>';

  function bindPasswordToggles(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var inputs = scope.querySelectorAll('input[type="password"]');
    Array.prototype.forEach.call(inputs, function (input) {
      if (input.getAttribute("data-password-bound") === "1") return;
      input.setAttribute("data-password-bound", "1");
      var wrap = document.createElement("span");
      wrap.className = "password-field";
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "password-toggle";
      btn.setAttribute("aria-label", "Show password");
      btn.innerHTML = EYE_OPEN;
      btn.addEventListener("click", function () {
        var showing = input.type === "text";
        var value = input.value;
        var start = input.selectionStart;
        var end = input.selectionEnd;
        input.type = showing ? "password" : "text";
        input.value = value;
        btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
        btn.innerHTML = showing ? EYE_OPEN : EYE_OFF;
        input.focus();
        if (typeof start === "number" && typeof input.setSelectionRange === "function") {
          try {
            input.setSelectionRange(start, end);
          } catch (e) {
            /* some browsers refuse a range on a password field */
          }
        }
      });
      wrap.appendChild(btn);
    });
  }

  var BOOKING_NOTICE =
    /^New booking (\S+) received\. (Chauffeur|Self-drive), pickup (.+?) on (\d{4}-\d{2}-\d{2})\. Payment: (\w+)\.(?: Notes: ([\s\S]*))?$/;

  function bookingDetailListHtml(rows) {
    return (
      '<ul class="booking-detail-list booking-detail-list-chat">' +
      rows
        .map(function (r) {
          return "<li><strong>" + r[0] + ":</strong> <span>" + r[1] + "</span></li>";
        })
        .join("") +
      "</ul>"
    );
  }

  function bookingDetailRowsFromRecord(b) {
    var esc = NS.security.escapeHtml;
    var v = NS.domain.getVehicle(b.vehicleId);
    var vehicleLabel = NS.domain.vehicleDisplayName
      ? NS.domain.vehicleDisplayName(b.vehicleId, b)
      : v
        ? v.name
        : "—";
    var u = NS.auth.userById(b.userId);
    var customerName = u ? ((u.firstName || "") + " " + (u.lastName || "")).trim() : "Customer";
    var driveMode = b.driveMode === "chauffeur" ? "Chauffeur" : "Self-drive";
    var methodLabel = { cash: "Cash", cashless: "Cashless", card: "Card" };
    var paymentLine =
      b.paymentStatus === "paid"
        ? b.payment
          ? "Paid · " +
            (methodLabel[b.payment.method] || "Cash") +
            (b.payment.method !== "cash" && b.payment.brand ? " · " + b.payment.brand : "")
          : "Paid"
        : "Unpaid";
    var rows = [
      ["Booking sent", esc(fmtDateTime(b.createdAt || b.dateReserve || b.updatedAt))],
      ["Queue", esc(NS.domain.bookingQueueText ? NS.domain.bookingQueueText(b) : "—")],
      ["Booking ID", esc(b.ref || b.id)],
      [
        "Customer",
        esc(customerName) +
          (u && u.phone ? " · " + esc(u.phone) : "") +
          (u && u.email ? " · " + esc(u.email) : "")
      ],
      ["Vehicle", esc(vehicleLabel === "—" ? "—" : vehicleLabel + (v && v.plate ? " · " + v.plate : ""))],
      ["Drive mode", esc(driveMode)],
      [
        "Driver",
        b.driveMode === "chauffeur"
          ? (NS.domain.getDriver ? NS.domain.getDriver(b.driverDetailsId) : null)
            ? esc(NS.domain.getDriver(b.driverDetailsId).fullName) + " · " + esc(NS.domain.getDriver(b.driverDetailsId).phone)
            : "Not assigned yet"
          : "—"
      ],
      ["Pick-up Location", esc(b.pickup || "—") + (b.pickupTime ? " · " + esc(b.pickupTime) : "")],
      [
        b.driveMode === "chauffeur"
          ? "Drop-off Location"
          : NS.domain.isSelfDeliver && NS.domain.isSelfDeliver(b)
            ? "Deliver to"
            : "Return Location",
        esc(b.dropoff || "—") + (b.returnTime ? " · " + esc(b.returnTime) : "")
      ],
      ["Pick-up date", fmtDate(b.startDate)],
      ["Return date", fmtDate(b.endDate)],
      ["Passengers", esc(String(b.numberOfPassengers || 1))],
      ["Payment", esc(paymentLine)],
      ["Total amount", peso(b.total)],
      ["Status", esc(statusLabel(b.status) || "—")]
    ];
    if (b.returnNotes) rows.push(["Return notes", esc(b.returnNotes)]);
    var noteParts = splitBookingNotes(b.notes, b.driverInfo && b.driverInfo.itinerary);
    if (noteParts.notes) rows.push(["Notes", esc(noteParts.notes)]);
    if (noteParts.itinerary) rows.push(["Itinerary", esc(noteParts.itinerary)]);
    return rows;
  }

  /* Keep itinerary as its own desk bullet when it was stored inside notes. */
  function splitBookingNotes(notes, itineraryHint) {
    var text = String(notes || "").trim();
    var itinerary = String(itineraryHint || "").trim();
    if (text) {
      var m = text.match(/(?:^|\n|·\s*|\s+)Itinerary:\s*([\s\S]+)$/i);
      if (m) {
        itinerary = itinerary || m[1].trim();
        text = text.slice(0, m.index).replace(/(?:\s*·\s*|\s+)$/, "").trim();
      }
    }
    return { notes: text, itinerary: itinerary };
  }

  function bookingDetailRowsFromNotice(body, thread) {
    var esc = NS.security.escapeHtml;
    var m = BOOKING_NOTICE.exec(body || "");
    var contact = thread
      ? [thread.customerName, thread.customerPhone, thread.customerEmail].filter(Boolean).map(esc).join(" · ")
      : "";
    var rows = [["Booking ID", esc((thread && thread.bookingRef) || (m && m[1]) || "—")], ["Customer", contact || "—"]];
    if (m) {
      rows.push(
        ["Drive mode", esc(m[2])],
        ["Pick-up Location", esc(m[3])],
        ["Pick-up date", fmtDate(m[4])],
        ["Payment", esc(m[5].charAt(0).toUpperCase() + m[5].slice(1))]
      );
      if (m[6]) {
        var noticeParts = splitBookingNotes(m[6]);
        if (noticeParts.notes) rows.push(["Notes", esc(noticeParts.notes)]);
        if (noticeParts.itinerary) rows.push(["Itinerary", esc(noticeParts.itinerary)]);
      }
    }
    return rows;
  }

  function isBookingNoticeBody(body) {
    return BOOKING_NOTICE.test(body || "") || /^New booking \S+ received\./.test(body || "");
  }

  function chatMessageBodyHtml(body, thread) {
    if (!isBookingNoticeBody(body)) {
      return "<p>" + NS.security.escapeHtml(body) + "</p>";
    }
    var booking = thread && thread.bookingId && NS.domain.getBooking ? NS.domain.getBooking(thread.bookingId) : null;
    var rows = booking ? bookingDetailRowsFromRecord(booking) : bookingDetailRowsFromNotice(body, thread);
    return '<p class="chat-lead">New booking received</p>' + bookingDetailListHtml(rows);
  }

  function termsBodyHtml(kind) {
    var terms = NS.domain && NS.domain.rentalTerms ? NS.domain.rentalTerms(kind) : null;
    if (!terms) return "<p>Rental terms are unavailable right now.</p>";
    var esc = NS.security.escapeHtml;
    var html = terms.intro ? "<p>" + esc(terms.intro) + "</p>" : "";
    (terms.sections || []).forEach(function (section) {
      html += "<section><h3>" + esc(section.heading) + "</h3><ul>";
      (section.items || []).forEach(function (item) {
        html += "<li>" + esc(item) + "</li>";
      });
      html += "</ul></section>";
    });
    return html;
  }

  function closeTermsModal() {
    var overlay = document.getElementById("terms-modal");
    if (!overlay) return;
    document.removeEventListener("keydown", onTermsKey);
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }

  function onTermsKey(e) {
    if (e.key === "Escape") closeTermsModal();
  }

  function openTerms(kind) {
    closeTermsModal();
    var terms = NS.domain && NS.domain.rentalTerms ? NS.domain.rentalTerms(kind) : { title: "Rental terms" };
    var overlay = document.createElement("div");
    overlay.id = "terms-modal";
    overlay.className = "password-modal terms-modal";
    overlay.innerHTML =
      '<article class="password-dialog terms-dialog" role="dialog" aria-modal="true" aria-labelledby="terms-title">' +
      '<div class="password-dialog-head">' +
      '<h2 id="terms-title">' +
      NS.security.escapeHtml(terms.title || "Rental terms") +
      "</h2>" +
      iconAction({
        className: "btn-ghost",
        label: "Close",
        src: actionIconPath("close-contract.png"),
        attrs: 'data-terms-close type="button"'
      }) +
      "</div>" +
      '<div class="terms-body">' +
      termsBodyHtml(kind) +
      "</div>" +
      "</article>";
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest("[data-terms-close]")) closeTermsModal();
    });
    document.addEventListener("keydown", onTermsKey);
    document.body.appendChild(overlay);
    var closeBtn = overlay.querySelector("[data-terms-close]");
    if (closeBtn) closeBtn.focus();
  }

  function privacyBodyHtml() {
    return (
      "<p>iDrive CDO collects personal data under the Data Privacy Act of 2016 (Republic Act No. 10173).</p>" +
      "<h3>What we collect</h3>" +
      "<ul><li>Name, mobile number, email, address, and birth date</li>" +
      "<li>Photos and numbers of your government ID and, for self-drive, your driver’s license</li>" +
      "<li>If you are 17 or below, parent or guardian name, mobile number, ID, and consent</li>" +
      "<li>Booking dates, locations, payments, and messages with the desk</li></ul>" +
      "<h3>Why we collect it</h3>" +
      "<ul><li>To confirm who is renting the car and that they are allowed to drive or travel</li>" +
      "<li>To prevent overlapping reservations and to contact you about the trip</li>" +
      "<li>To meet our legal and safety duties</li></ul>" +
      "<h3>How long we keep it</h3>" +
      "<p>We keep booking and ID records for as long as the rental account is active, and for up to five years after your last trip unless a shorter period is required or you ask us to delete your data.</p>" +
      "<h3>Who can see it</h3>" +
      "<p>Only Admin and Staff can view uploaded IDs. Drivers see trip details they need for an assigned chauffeur booking, not your ID photos. We do not sell your data.</p>" +
      "<h3>Your rights</h3>" +
      "<p>You may request to view or delete your personal data from your Account page. Staff will review a delete request before the account is disabled and identifying fields are cleared.</p>" +
      "<h3>Companies that handle your data for us</h3>" +
      "<ul><li><strong>Supabase</strong>: database where accounts, bookings, payments, and ID records are stored</li>" +
      "<li><strong>Vercel</strong>: hosts this website, the booking API, and the maintenance-prediction service</li>" +
      "<li><strong>Google</strong>: Google Sign-In if you choose it, and the Gemini service that reads the text on an ID photo when you use the ID reader</li>" +
      "<li><strong>OpenStreetMap (Nominatim)</strong>: turns the address you type into a map pin</li>" +
      "<li><strong>Brevo</strong>: email delivery service that sends booking confirmations and password reset codes</li>" +
      "<li><strong>Google Fonts, jsDelivr, and unpkg</strong>: deliver fonts and page libraries, so they see your IP address like any website you visit</li></ul>" +
      "<h3>Cookies and browser storage</h3>" +
      "<p>We use your browser’s storage to keep you signed in and to remember your bookings on this device. We do not use advertising or analytics cookies.</p>" +
      "<h3>Report a security problem</h3>" +
      "<p>If you find a weakness in this site, email <strong>hello@idrivecdo.ph</strong> with the subject “Security” and give us time to fix it before you share it.</p>" +
      '<p class="fineprint">Last updated November 14, 2026.</p>'
    );
  }

  function openPrivacy() {
    closeTermsModal();
    var overlay = document.createElement("div");
    overlay.id = "terms-modal";
    overlay.className = "password-modal terms-modal";
    overlay.innerHTML =
      '<article class="password-dialog terms-dialog" role="dialog" aria-modal="true" aria-labelledby="terms-title">' +
      '<div class="password-dialog-head">' +
      '<h2 id="terms-title">Data Privacy notice</h2>' +
      iconAction({
        className: "btn-ghost",
        label: "Close",
        src: actionIconPath("close-contract.png"),
        attrs: 'data-terms-close type="button"'
      }) +
      "</div>" +
      '<div class="terms-body">' +
      privacyBodyHtml() +
      "</div>" +
      "</article>";
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest("[data-terms-close]")) closeTermsModal();
    });
    document.addEventListener("keydown", onTermsKey);
    document.body.appendChild(overlay);
    var closeBtn = overlay.querySelector("[data-terms-close]");
    if (closeBtn) closeBtn.focus();
  }

  function loadScriptOnce(src, flag) {
    return new Promise(function (resolve, reject) {
      if (global[flag]) {
        resolve();
        return;
      }
      var existing = document.querySelector('script[data-pdf-lib="' + flag + '"]');
      if (existing) {
        existing.addEventListener("load", function () {
          global[flag] = true;
          resolve();
        });
        existing.addEventListener("error", function () {
          reject(new Error("Could not load PDF exporter."));
        });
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
        reject(new Error("Could not load PDF exporter. Check your internet connection."));
      };
      document.head.appendChild(script);
    });
  }

  function loadContractPdfLibs() {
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

  function ensureContractPrintCss() {
    if (document.querySelector('link[data-contract-print-css="1"]')) return;
    var base = document.body.getAttribute("data-base") || "../";
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = base + "shared/css/contract-print.css?v=20261202dlfix1";
    link.setAttribute("data-contract-print-css", "1");
    document.head.appendChild(link);
  }

  function triggerBlobDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename || "contract.pdf";
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    global.setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 1500);
  }

  function buildPdfFromNode(captureNode, filename, opts) {
    opts = opts || {};
    var widthPx = opts.widthPx || 680;
    var JsPDF = global.jspdf.jsPDF;
    return global
      .html2canvas(captureNode, {
        scale: 2,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        width: widthPx,
        windowWidth: widthPx,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        onclone: function (clonedDoc, clonedEl) {
          var host =
            (clonedEl && clonedEl.closest && clonedEl.closest("[data-pdf-export-host]")) ||
            (clonedDoc && clonedDoc.querySelector && clonedDoc.querySelector("[data-pdf-export-host]"));
          if (host) {
            host.style.opacity = "1";
            host.style.visibility = "visible";
            host.style.left = "0";
            host.style.top = "0";
            host.style.zIndex = "1";
            host.style.position = "static";
            host.style.transform = "none";
          }
          if (clonedEl && clonedEl.style) {
            clonedEl.style.opacity = "1";
            clonedEl.style.visibility = "visible";
            clonedEl.style.transform = "none";
            clonedEl.style.position = "static";
          }
          var hide = clonedDoc.querySelectorAll
            ? clonedDoc.querySelectorAll("[data-pdf-hide], .booking-receipt-actions, .rating-panel")
            : [];
          for (var i = 0; i < hide.length; i++) {
            hide[i].style.display = "none";
          }
        }
      })
      .then(function (canvas) {
        var pdf = new JsPDF({
          unit: "mm",
          format: "a4",
          orientation: "portrait",
          compress: true
        });
        var margin = 15;
        var innerWidth = pdf.internal.pageSize.getWidth() - margin * 2;
        var innerHeight = pdf.internal.pageSize.getHeight() - margin * 2 - 0.2;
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

        triggerBlobDownload(pdf.output("blob"), filename);
      });
  }

  function setContractDownloadStatus(overlay, message, kind) {
    if (!overlay) return;
    var status = overlay.querySelector("[data-contract-download-status]");
    if (!status) return;
    if (!message) {
      status.hidden = true;
      status.textContent = "";
      status.className = "contract-download-status";
      return;
    }
    status.hidden = false;
    status.textContent = message;
    status.className = "contract-download-status" + (kind ? " is-" + kind : "");
  }

  function downloadContractPdf(bodyHtml, btn, overlay, context) {
    if (btn) btn.disabled = true;
    setContractDownloadStatus(overlay, "Preparing PDF download…", "ok");
    if (!bodyHtml) {
      var liveDocHtml = overlay && overlay.querySelector(".rental-contract-doc");
      if (liveDocHtml) bodyHtml = liveDocHtml.outerHTML;
    }
    if (!bodyHtml) {
      setContractDownloadStatus(overlay, "Contract content is missing.", "err");
      if (btn) btn.disabled = false;
      return Promise.resolve();
    }
    if (bodyHtml.indexOf("rental-contract-doc") === -1) {
      bodyHtml = '<div class="rental-contract-doc">' + bodyHtml + "</div>";
    }

    context = context || {};
    var bookingRef = context.bookingRef ? String(context.bookingRef) : "";
    var stamp = new Date();
    function two(n) {
      return (n < 10 ? "0" : "") + n;
    }
    var stampName = stamp.getFullYear() + two(stamp.getMonth() + 1) + two(stamp.getDate());
    var filename = "iDrive-car-rental-contract-" + stampName + ".pdf";
    if (bookingRef) {
      filename =
        "iDrive-car-rental-contract-" +
        bookingRef.replace(/[^\w-]+/g, "") +
        "-" +
        stampName +
        ".pdf";
    }

    ensureContractPrintCss();

    var host = document.createElement("div");
    host.id = "contract-print-root";
    host.className = "contract-print-embed-host";
    host.setAttribute("aria-hidden", "true");
    host.setAttribute("data-pdf-export-host", "1");
    /* Keep in layout for html2canvas, but invisible to the user. Clone is made visible in onclone. */
    host.style.cssText =
      "position:fixed;left:0;top:0;width:680px;margin:0;padding:0;background:#fff;" +
      "z-index:-1;opacity:0;visibility:hidden;pointer-events:none;overflow:visible;";
    host.innerHTML = bodyHtml;
    document.body.appendChild(host);

    var captureNode = host.querySelector(".rental-contract-doc") || host;
    captureNode.style.width = "680px";
    captureNode.style.maxWidth = "680px";
    captureNode.style.margin = "0";
    captureNode.style.padding = "0 0 32px";
    captureNode.style.position = "static";
    captureNode.style.transform = "none";
    captureNode.style.overflow = "visible";

    function cleanupHost() {
      if (host.parentNode) host.parentNode.removeChild(host);
    }

    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(resolve);
      });
    })
      .then(function () {
        setContractDownloadStatus(overlay, "Building PDF…", "ok");
        return loadContractPdfLibs();
      })
      .then(function () {
        setContractDownloadStatus(overlay, "Saving PDF…", "ok");
        try {
          global.scrollTo(0, 0);
        } catch (e) {
          /* ignore */
        }
        return buildPdfFromNode(captureNode, filename, { widthPx: 680 });
      })
      .then(function () {
        setContractDownloadStatus(overlay, "Contract PDF downloaded.", "ok");
      })
      .catch(function (err) {
        var raw = (err && err.message) || "";
        setContractDownloadStatus(
          overlay,
          raw || "Could not download the contract PDF.",
          "err"
        );
      })
      .then(function () {
        cleanupHost();
        if (btn) btn.disabled = false;
      });
  }

  function downloadReceiptPdf(receiptEl, btn) {
    if (!receiptEl) {
      toast("Receipt is not available.", "err");
      return Promise.resolve();
    }
    if (btn) btn.disabled = true;
    var stamp = new Date();
    function two(n) {
      return (n < 10 ? "0" : "") + n;
    }
    var stampName = stamp.getFullYear() + two(stamp.getMonth() + 1) + two(stamp.getDate());
    var refEl = receiptEl.querySelector(".eyebrow");
    var refText = refEl ? String(refEl.textContent || "").replace(/^Booking\s+/i, "").trim() : "";
    var filename =
      "iDrive-booking-receipt-" +
      (refText ? refText.replace(/[^\w-]+/g, "") + "-" : "") +
      stampName +
      ".pdf";

    var host = document.createElement("div");
    host.setAttribute("data-pdf-export-host", "1");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText =
      "position:fixed;left:0;top:0;width:720px;margin:0;padding:16px;background:#fff;" +
      "z-index:-1;opacity:0;visibility:hidden;pointer-events:none;overflow:visible;box-sizing:border-box;";
    host.innerHTML = receiptEl.outerHTML;
    var cloneReceipt = host.firstElementChild;
    if (cloneReceipt) {
      cloneReceipt.style.width = "100%";
      cloneReceipt.style.maxWidth = "688px";
      cloneReceipt.style.margin = "0";
      cloneReceipt.style.boxShadow = "none";
      cloneReceipt.style.overflow = "visible";
    }
    document.body.appendChild(host);

    return new Promise(function (resolve) {
      requestAnimationFrame(function () {
        requestAnimationFrame(resolve);
      });
    })
      .then(function () {
        return loadContractPdfLibs();
      })
      .then(function () {
        return buildPdfFromNode(cloneReceipt || host, filename, { widthPx: 720 });
      })
      .then(function () {
        toast("Receipt PDF downloaded.", "ok");
      })
      .catch(function (err) {
        toast((err && err.message) || "Could not download the receipt PDF.", "err");
      })
      .then(function () {
        if (host.parentNode) host.parentNode.removeChild(host);
        if (btn) btn.disabled = false;
      });
  }

  function openRentalContract(context) {
    closeTermsModal();
    var bodyHtml =
      NS.domain && NS.domain.rentalContractHtml
        ? NS.domain.rentalContractHtml(context || {})
        : "<p>Contract is unavailable.</p>";
    var overlay = document.createElement("div");
    overlay.id = "terms-modal";
    overlay.className = "password-modal terms-modal contract-modal";
    overlay.innerHTML =
      '<article class="password-dialog terms-dialog contract-dialog" role="dialog" aria-modal="true" aria-labelledby="terms-title">' +
      '<div class="password-dialog-head">' +
      '<h2 id="terms-title">Car rental contract</h2>' +
      '<div class="contract-head-actions">' +
      iconAction({
        className: "btn-ghost",
        extraClass: "btn-contract-print",
        src: actionIconPath("print-contract.png"),
        label: "Download PDF",
        attrs: "data-contract-download"
      }) +
      iconAction({
        className: "btn-ghost",
        extraClass: "btn-contract-close",
        src: actionIconPath("close-contract.png"),
        label: "Close",
        attrs: "data-terms-close"
      }) +
      "</div></div>" +
      '<p class="contract-download-status" data-contract-download-status hidden role="status" aria-live="polite"></p>' +
      '<div class="terms-body contract-body">' +
      bodyHtml +
      "</div>" +
      "</article>";
    overlay.addEventListener("click", function (e) {
      var hit = clickTarget(e);
      if (!hit) return;
      if (e.target === overlay || hit.closest("[data-terms-close]")) {
        closeTermsModal();
        return;
      }
      var downloadBtn = hit.closest("[data-contract-download]");
      if (downloadBtn) {
        e.preventDefault();
        downloadContractPdf(bodyHtml, downloadBtn, overlay, context || {});
      }
    });
    document.addEventListener("keydown", onTermsKey);
    document.body.appendChild(overlay);
    var closeBtn = overlay.querySelector("[data-terms-close]");
    if (closeBtn) closeBtn.focus();
  }

  function bindTerms() {
    if (document.documentElement.getAttribute("data-terms-bound") === "1") return;
    document.documentElement.setAttribute("data-terms-bound", "1");
    document.addEventListener("click", function (e) {
      var hit = clickTarget(e);
      if (!hit) return;
      var privacy = hit.closest("[data-privacy-open]");
      if (privacy) {
        e.preventDefault();
        e.stopPropagation();
        openPrivacy();
        return;
      }
      var contractBtn = hit.closest("[data-contract-open]");
      if (contractBtn) {
        e.preventDefault();
        e.stopPropagation();
        var bookingId = contractBtn.getAttribute("data-contract-open");
        var context = {};
        if (bookingId && NS.domain && NS.domain.getBooking && NS.domain.contractContextFromBooking) {
          var booking = NS.domain.getBooking(bookingId);
          if (booking) context = NS.domain.contractContextFromBooking(booking);
        }
        openRentalContract(context);
        return;
      }
      var btn = hit.closest("[data-terms-open]");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      openTerms(btn.getAttribute("data-terms-open") || "account");
    });
  }

  function isBookingLink(link) {
    if (!link) return false;
    if (link.getAttribute("data-book") === "1") return true;
    var href = link.getAttribute("href") || "";
    if (/booking\/book\.html/i.test(href)) return true;
    return String(link.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() === "book a car";
  }

  function bindGuestBooking() {
    if (document.documentElement.getAttribute("data-guest-book") === "1") return;
    document.documentElement.setAttribute("data-guest-book", "1");
    document.addEventListener("click", function (e) {
      var link = e.target.closest && e.target.closest("a");
      if (!isBookingLink(link)) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (link.getAttribute("target") === "_blank") return;
      var me = NS.auth && NS.auth.current ? NS.auth.current() : null;
      if (me) return;
      e.preventDefault();
      openAuthModal(link.href);
    });
  }

  function authAlert(box, message) {
    if (!box) return;
    box.hidden = !message;
    box.textContent = message || "";
  }

  var GSI_SRC = "https://accounts.google.com/gsi/client?hl=en";
  var gsiPromise = null;
  var GOOGLE_MARK =
    '<svg class="google-g" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>' +
    '<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>' +
    '<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>' +
    '<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>' +
    "</svg>";
  var GOOGLE_BTN_LABEL = GOOGLE_MARK + '<span class="google-label">Google</span>';

  function loadGsi() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      return Promise.resolve();
    }
    if (gsiPromise) return gsiPromise;
    gsiPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () {
        gsiPromise = null;
        reject(new Error("Could not load Google sign-in. Check your connection."));
      };
      document.head.appendChild(s);
    });
    return gsiPromise;
  }

  function openAuthModal(nextHref, options) {
    options = options || {};
    var opener = document.activeElement;
    var existing = document.getElementById("auth-overlay");
    if (existing) existing.remove();

    var overlay = document.createElement("div");
    overlay.id = "auth-overlay";
    overlay.className = "auth-overlay";
    overlay.innerHTML =
      '<div class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">' +
      '<div class="password-dialog-head">' +
      '<h2 id="auth-modal-title">Sign in</h2>' +
      '<button type="button" class="btn btn-ghost auth-close" data-auth-close aria-label="Close">×</button>' +
      "</div>" +
      '<div id="auth-modal-alert" class="notice" role="alert" hidden></div>' +
      '<form id="auth-login-panel" novalidate>' +
      '<label class="field">Email <input class="form-control" name="email" type="email" autocomplete="username" required></label>' +
      '<label class="field">Password <input class="form-control" name="password" type="password" autocomplete="current-password" required></label>' +
      '<div class="auth-actions">' +
      '<div class="google-signin-slot">' +
      '<button type="button" class="btn google-custom" tabindex="-1" aria-hidden="true">' + GOOGLE_BTN_LABEL + "</button>" +
      '<div id="auth-modal-google-login" class="google-signin" aria-live="polite"></div>' +
      "</div>" +
      '<button class="btn btn-gold" type="submit">Sign in</button>' +
      "</div>" +
      '<p class="form-foot">No account yet? <button type="button" class="auth-switch" data-auth-panel="signup">Sign up</button></p>' +
      "</form>" +
      '<form id="auth-signup-panel" hidden novalidate>' +
      '<div class="form-grid">' +
      '<label class="field">First name <input class="form-control" name="firstName" maxlength="40" autocomplete="given-name" required></label>' +
      '<label class="field">Last name <input class="form-control" name="lastName" maxlength="40" autocomplete="family-name" required></label>' +
      '<label class="field">Mobile <input class="form-control" name="phone" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXXX" maxlength="24" required></label>' +
      '<label class="field">Email <input class="form-control" name="email" type="email" autocomplete="email" required></label>' +
      '<label class="field">Password <input class="form-control" name="password" type="password" autocomplete="new-password" required><span class="field-hint">8+ characters with upper, lower, number, and a symbol.</span></label>' +
      '<label class="field">Confirm password <input class="form-control" name="confirmPassword" type="password" autocomplete="new-password" required></label>' +
      '<label class="field field-span-2">Birth date <input class="form-control" name="birthdate" type="date" required></label>' +
      "</div>" +
      '<div class="terms-row"><label class="check-min"><input type="checkbox" name="privacy" value="1"> <span>I have read the Data Privacy notice and I consent (RA 10173). <button type="button" class="terms-read" data-privacy-open>Read the notice</button></span></label></div>' +
      '<div class="terms-row"><label class="check-min"><input type="checkbox" name="terms" value="1"> <span>I accept the rental terms <button type="button" class="terms-read" data-terms-open="account">Read the terms</button></span></label></div>' +
      '<div class="auth-actions">' +
      '<div class="google-signin-slot">' +
      '<button type="button" class="btn google-custom" tabindex="-1" aria-hidden="true">' + GOOGLE_BTN_LABEL + "</button>" +
      '<div id="auth-modal-google-signup" class="google-signin" aria-live="polite"></div>' +
      "</div>" +
      '<button class="btn btn-dark register-submit" type="submit">Create account</button>' +
      "</div>" +
      '<p class="fineprint google-signin-note">With Google, we\'ll ask for your mobile number right after you sign in.</p>' +
      '<p class="form-foot">Already registered? <button type="button" class="auth-switch" data-auth-panel="login">Sign in</button></p>' +
      "</form>" +
      '<form id="auth-google-phone-panel" hidden novalidate>' +
      '<p class="fineprint">Google doesn\'t share a mobile number. Add yours so the desk can reach you.</p>' +
      '<label class="field">Mobile <input class="form-control" name="phone" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXXX" maxlength="24" required></label>' +
      '<button class="btn btn-gold auth-submit" type="submit">Save number</button>' +
      "</form></div>";

    var dialog = overlay.querySelector(".auth-dialog");
    var alertBox = overlay.querySelector("#auth-modal-alert");
    var loginPanel = overlay.querySelector("#auth-login-panel");
    var signupPanel = overlay.querySelector("#auth-signup-panel");
    var phonePanel = overlay.querySelector("#auth-google-phone-panel");
    var title = overlay.querySelector("#auth-modal-title");
    var previousOverflow = document.body.style.overflow;
    var closed = false;
    var googlePhoneUser = null;
    var googleClientId = null;

    function finish(user) {
      closeModal("success");
      var bookForm = nextHref && /booking\/book\.html/i.test(nextHref);
      function go(href) {
        if (NS.loading && NS.loading.showSigningIn) NS.loading.showSigningIn();
        else if (NS.loading && NS.loading.show) NS.loading.show("Signing in");
        location.href = href;
      }
      if (user && user.role === "driver") {
        go(NS.routes.href("driverHome"));
        return;
      }
      if (user && bookForm && (user.role === "staff" || user.role === "admin")) {
        go(NS.routes.href("adminHome"));
        return;
      }
      if (options.stay && options.onSuccess) {
        if (NS.loading && NS.loading.hide) NS.loading.hide();
        options.onSuccess(user);
        return;
      }
      if (nextHref) go(nextHref);
      else if (NS.loading && NS.loading.hide) NS.loading.hide();
    }

    function closeModal(reason) {
      if (closed) return;
      closed = true;
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (opener && opener.focus) {
        try { opener.focus(); } catch (err) { /* the opener may be gone */ }
      }
      if (reason !== "success" && options.onClose) options.onClose();
    }

    function focusable() {
      return Array.prototype.filter.call(
        dialog.querySelectorAll("a[href], button:not([disabled]), input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled])"),
        function (el) { return !el.closest("[hidden]"); }
      );
    }

    function focusFirst() {
      var panel = !phonePanel.hidden
        ? phonePanel
        : loginPanel.hidden
        ? signupPanel
        : loginPanel;
      var input = panel.querySelector("input:not([type='hidden'])");
      if (input) input.focus();
    }

    function showPanel(which) {
      var signup = which === "signup";
      phonePanel.hidden = true;
      googlePhoneUser = null;
      loginPanel.hidden = signup;
      signupPanel.hidden = !signup;
      title.textContent = signup ? "Create an account" : "Sign in";
      authAlert(alertBox, "");
      focusFirst();
      renderVisibleGoogle();
    }

    function showGooglePhone(user) {
      googlePhoneUser = user;
      loginPanel.hidden = true;
      signupPanel.hidden = true;
      phonePanel.hidden = false;
      title.textContent = "Add your mobile number";
      authAlert(alertBox, "");
      if (NS.ui.bindAccountPhone && phonePanel.phone) {
        NS.ui.bindAccountPhone(phonePanel.phone, {
          button: phonePanel.querySelector('button[type="submit"]'),
          userId: user.id,
          ownPhone: function () { return ""; }
        });
      }
      focusFirst();
    }

    function onKey(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key !== "Tab") return;
      var items = focusable();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function googleUnavailable(host, msg) {
      if (!host) return;
      var slot = host.closest(".google-signin-slot") || host;
      slot.innerHTML =
        '<button type="button" class="btn google-fallback" aria-disabled="true" title="' +
        NS.security.escapeHtml(msg) +
        '">' +
        GOOGLE_BTN_LABEL +
        "</button>";
      slot.querySelector("button").addEventListener("click", function () {
        authAlert(alertBox, msg);
      });
    }

    function handleGoogleCredential(resp) {
      authAlert(alertBox, "Checking your Google account…");
      if (NS.loading && NS.loading.showSigningIn) NS.loading.showSigningIn();
      else if (NS.loading && NS.loading.show) NS.loading.show("Signing in");
      NS.api
        .googleSignIn(resp.credential)
        .then(function (data) {
          var user = NS.auth.googleSignIn(data);
          if (!NS.validation.canonicalPhone(user.phone)) {
            if (NS.loading && NS.loading.hide) NS.loading.hide();
            showGooglePhone(user);
            return;
          }
          finish(user);
        })
        .catch(function (err) {
          if (NS.loading && NS.loading.hide) NS.loading.hide();
          authAlert(alertBox, (err && err.message) || "Google sign-in failed.");
        });
    }

    function paintGoogleButton(host) {
      if (!host || !googleClientId || !window.google || !window.google.accounts) return;
      host.innerHTML = "";
      var slot = host.closest(".google-signin-slot");
      var btnWidth = slot ? Math.floor(slot.getBoundingClientRect().width) : 0;
      if (!btnWidth || btnWidth < 160) btnWidth = 200;
      window.google.accounts.id.renderButton(host, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "signin_with",
        shape: "rectangular",
        logo_alignment: "left",
        locale: "en",
        width: btnWidth
      });
    }

    function renderVisibleGoogle() {
      if (loginPanel.hidden === false) paintGoogleButton(overlay.querySelector("#auth-modal-google-login"));
      if (signupPanel.hidden === false) paintGoogleButton(overlay.querySelector("#auth-modal-google-signup"));
    }

    function mountModalGoogle() {
      var loginHost = overlay.querySelector("#auth-modal-google-login");
      var signupHost = overlay.querySelector("#auth-modal-google-signup");
      if (!NS.api || !NS.api.googleConfig) {
        googleUnavailable(loginHost, "Google sign-in is unavailable right now. Use email and password for now.");
        googleUnavailable(signupHost, "Google sign-in is unavailable right now. Use email and password for now.");
        return;
      }
      NS.api
        .googleConfig()
        .then(function (cfg) {
          if (!cfg || !cfg.client_id) {
            throw new Error("Google sign-in isn't set up yet. Use email and password for now.");
          }
          return loadGsi().then(function () {
            return cfg.client_id;
          });
        })
        .then(function (clientId) {
          if (closed) return;
          googleClientId = clientId;
          window.google.accounts.id.initialize({
            client_id: clientId,
            ux_mode: "popup",
            callback: handleGoogleCredential
          });
          renderVisibleGoogle();
        })
        .catch(function (err) {
          if (closed) return;
          var msg =
            err && err.name !== "ApiError" && err.message
              ? err.message
              : "Google sign-in is unavailable right now. Use email and password for now.";
          googleUnavailable(loginHost, msg);
          googleUnavailable(signupHost, msg);
        });
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModal();
      if (e.target.closest("[data-auth-close]")) closeModal();
      var panel = e.target.closest("[data-auth-panel]");
      if (panel) showPanel(panel.getAttribute("data-auth-panel"));
    });

    loginPanel.addEventListener("submit", function (e) {
      e.preventDefault();
      authAlert(alertBox, "");
      var btn = loginPanel.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Signing in…";
      }
      if (NS.loading && NS.loading.showSigningIn) NS.loading.showSigningIn();
      else if (NS.loading && NS.loading.show) NS.loading.show("Signing in");
      NS.auth
        .login(loginPanel.email.value, loginPanel.password.value)
        .then(finish)
        .catch(function (err) {
          if (NS.loading && NS.loading.hide) NS.loading.hide();
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Sign in";
          }
          if (NS.ui.bindCsrf) NS.ui.bindCsrf(loginPanel);
          authAlert(alertBox, (err && err.message) || "Sign in failed. Check the email and password.");
        });
    });

    signupPanel.addEventListener("submit", function (e) {
      e.preventDefault();
      authAlert(alertBox, "");
      var btn = signupPanel.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Creating…";
      }
      function fail(message) {
        if (NS.loading && NS.loading.hide) NS.loading.hide();
        if (btn) {
          btn.disabled =
            !!(signupPanel.phone && signupPanel.phone.getAttribute("data-phone-blocked") === "1") ||
            !!(signupPanel.email && signupPanel.email.getAttribute("data-email-blocked") === "1");
          btn.textContent = "Create account";
        }
        authAlert(alertBox, message || "Could not create the account.");
      }
      if (
        (signupPanel.phone && signupPanel.phone.getAttribute("data-phone-blocked") === "1") ||
        (signupPanel.email && signupPanel.email.getAttribute("data-email-blocked") === "1")
      ) {
        fail("Use an email and mobile number that are not already registered.");
        return;
      }
      if (NS.loading && NS.loading.showSigningIn) NS.loading.showSigningIn();
      else if (NS.loading && NS.loading.show) NS.loading.show("Signing in");
      Promise.resolve()
        .then(function () {
          if (NS.ui.bindCsrf) NS.ui.bindCsrf(signupPanel);
          var csrf = signupPanel.querySelector('[name="csrf"]');
          return NS.auth.register({
            firstName: signupPanel.firstName.value,
            lastName: signupPanel.lastName.value,
            email: signupPanel.email.value,
            phone: signupPanel.phone.value,
            password: signupPanel.password.value,
            confirmPassword: signupPanel.confirmPassword.value,
            birthdate: signupPanel.birthdate.value,
            privacy: signupPanel.privacy.checked,
            terms: signupPanel.terms.checked
          }, csrf ? csrf.value : "");
        })
        .then(finish)
        .catch(function (err) {
          fail(err && err.message);
        });
    });

    phonePanel.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!googlePhoneUser) return;
      var input = phonePanel.phone;
      var btn = phonePanel.querySelector('button[type="submit"]');
      if (input.getAttribute("data-phone-blocked") === "1") return;
      authAlert(alertBox, "");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Saving…";
      }
      NS.auth
        .ensurePhoneFree(input.value, googlePhoneUser.id)
        .then(function () {
          NS.auth.setPhone(input.value);
          finish(NS.auth.current() || googlePhoneUser);
        })
        .catch(function (err) {
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Save number";
          }
          var message = (err && err.message) || "Could not save that mobile number.";
          authAlert(alertBox, message);
          if (NS.ui.fieldError) NS.ui.fieldError(input, message);
        });
    });

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    document.body.appendChild(overlay);
    if (NS.ui.bindCsrf) {
      NS.ui.bindCsrf(loginPanel);
      NS.ui.bindCsrf(signupPanel);
    }
    if (NS.ui.bindPasswordToggles) NS.ui.bindPasswordToggles(overlay);
    var signupSubmit = signupPanel.querySelector('button[type="submit"]');
    if (NS.ui.bindAccountPhone && signupPanel.phone) {
      NS.ui.bindAccountPhone(signupPanel.phone, {
        button: signupSubmit,
        ownPhone: function () { return ""; }
      });
    }
    if (NS.ui.bindAccountEmail && signupPanel.email) {
      NS.ui.bindAccountEmail(signupPanel.email, {
        button: signupSubmit,
        ownEmail: function () { return ""; }
      });
    }
    if (NS.ui.markRequired) NS.ui.markRequired(overlay);
    mountModalGoogle();
    focusFirst();
  }

  NS.ui = {
    peso: peso,
    statusLabel: statusLabel,
    fmtDate: fmtDate,
    qs: qs,
    toast: toast,
    actionIconPath: actionIconPath,
    actionButtonMeta: actionButtonMeta,
    iconAction: iconAction,
    askYesNo: askYesNo,
    askBadRenterReason: askBadRenterReason,
    openTerms: openTerms,
    openPrivacy: openPrivacy,
    openRentalContract: openRentalContract,
    downloadContractPdf: downloadContractPdf,
    downloadReceiptPdf: downloadReceiptPdf,
    bookingDetailListHtml: bookingDetailListHtml,
    fmtDateTime: fmtDateTime,
    bookingDetailRowsFromRecord: bookingDetailRowsFromRecord,
    chatMessageBodyHtml: chatMessageBodyHtml,
    isBookingNoticeBody: isBookingNoticeBody,
    mountChrome: mountChrome,
    markRequired: markRequired,
    goBack: goBack,
    statusBadge: statusBadge,
    starsDisplay: starsDisplay,
    vehicleCard: vehicleCard,
    bindCsrf: bindCsrf,
    fieldError: fieldError,
    bindAccountPhone: bindAccountPhone,
    bindAccountEmail: bindAccountEmail,
    clearErrors: clearErrors,
    avatarHtml: avatarHtml,
    readImageAsAvatar: readImageAsAvatar,
    readLicensePhoto: readLicensePhoto,
    readIdPhoto: readIdPhoto,
    bindPasswordToggles: bindPasswordToggles,
    openAuthModal: openAuthModal
  };
})(window);
