(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});
  NS.pages = NS.pages || {};

  /*
   * Renders a booking's details as a clear bulleted list (one item per line)
   * for the Admin and Staff desk views. Only lines that have data are shown.
   */
  function bookingDetailList(b) {
    var rows = NS.ui.bookingDetailRowsFromRecord(b).filter(function (r) {
      return r[0] !== "Driver";
    });
    return NS.ui.bookingDetailListHtml(rows);
  }

  function checkFirstBadge(b) {
    var first = NS.domain.firstBookingToCheck && NS.domain.firstBookingToCheck();
    if (!first || !b || first.id !== b.id) return "";
    return NS.ui.statusBadge("check_first");
  }

  function deskVehicleName(b) {
    if (!b) return "";
    return NS.domain.vehicleDisplayName ? NS.domain.vehicleDisplayName(b.vehicleId, b) : "";
  }

  function openPaymentReceipt(src, ref) {
    var old = document.getElementById("pay-receipt-modal");
    if (old) old.remove();
    var modal = document.createElement("div");
    modal.id = "pay-receipt-modal";
    modal.className = "password-modal";
    modal.innerHTML =
      '<article class="password-dialog" role="dialog" aria-modal="true" aria-labelledby="pay-receipt-title">' +
      '<div class="password-dialog-head"><h2 id="pay-receipt-title">GCash / cashless receipt' +
      (ref ? " · " + NS.security.escapeHtml(ref) : "") +
      "</h2>" +
      NS.ui.iconAction({
        className: "btn-ghost",
        label: "Close",
        src: NS.ui.actionIconPath("close-contract.png"),
        attrs: 'data-receipt-close type="button"'
      }) +
      "</div>" +
      '<div class="license-photo-view"><img src="' +
      String(src).replace(/"/g, "") +
      '" alt="GCash or cashless receipt"></div></article>';
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-receipt-close]")) modal.remove();
    });
    document.body.appendChild(modal);
  }

  var DESK_ICON = {
    pay: "../shared/img/icons/record-payment.png",
    approve: "../shared/img/icons/approve.png",
    id: "../shared/img/icons/view-id.png",
    contract: "../shared/img/icons/view-contract.svg",
    save: "../shared/img/icons/save.png"
  };

  function saveActionButtonHtml(label) {
    return (
      '<button class="btn btn-pay btn-save-action" type="submit">' +
      '<img class="btn-save-action-icon" src="' +
      DESK_ICON.save +
      '" alt="" width="20" height="20" decoding="async">' +
      "<span>" +
      NS.security.escapeHtml(label || "Save") +
      "</span></button>"
    );
  }

  function deskAttr(e, name) {
    var el = e.target && e.target.closest ? e.target.closest("[" + name + "]") : null;
    return el ? el.getAttribute(name) : null;
  }

  function deskIconAction(opts) {
    opts = opts || {};
    if (opts.className === "btn-reject") opts.className = "btn-cancel";
    if (opts.svg && !opts.src) {
      opts.src = NS.ui.actionIconPath("cancel-trip.png");
      opts.svg = null;
    }
    return NS.ui.iconAction(opts);
  }

  /* Desk actions for one booking (Approve / Reject / Start / Complete / payment). */
  function bookingDeskPrimaryActions(b) {
    var primary = "";
    var unpaid =
      b.paymentStatus !== "paid" && b.status !== "cancelled" && b.status !== "rejected";
    if (b.status === "pending") {
      primary += deskIconAction({
        className: "btn-cancel",
        attrs: 'data-act="rejected" data-id="' + b.id + '"',
        label: "Reject",
        src: NS.ui.actionIconPath("cancel-trip.png")
      });
      if (unpaid) {
        primary += deskIconAction({
          tag: "a",
          className: "btn-pay",
          href: "payments.html?booking=" + encodeURIComponent(b.id),
          label: "Record payment",
          src: DESK_ICON.pay
        });
        primary += deskIconAction({
          className: "btn-approve",
          attrs: 'data-act="confirmed" data-id="' + b.id + '"',
          disabled: true,
          label: "Approve",
          title: "Record payment before approving",
          src: DESK_ICON.approve,
          imgClass: "btn-desk-action-approve"
        });
      } else {
        primary += deskIconAction({
          className: "btn-approve",
          attrs: 'data-act="confirmed" data-id="' + b.id + '"',
          label: "Approve",
          src: DESK_ICON.approve,
          imgClass: "btn-desk-action-approve"
        });
      }
    } else if (unpaid) {
      primary += deskIconAction({
        tag: "a",
        className: "btn-pay",
        href: "payments.html?booking=" + encodeURIComponent(b.id),
        label: "Record payment",
        src: DESK_ICON.pay
      });
    }
    if (b.status === "confirmed" && b.startRequestedAt) {
      primary +=
        '<button class="btn btn-approve" type="button" data-act="ongoing" data-id="' +
        b.id +
        '">Approve start</button>';
    }
    if (b.status === "ongoing") {
      primary +=
        '<button class="btn btn-approve" type="button" data-act="completed" data-id="' +
        b.id +
        '">Complete trip</button>';
    }
    if (b.status === "return_requested") {
      primary +=
        '<button class="btn btn-approve" type="button" data-accept-return="' +
        b.id +
        '">Approve return</button>';
    }
    return primary;
  }

  function bookingDeskRemoveAction(b) {
    if (b.status === "pending" || b.status === "confirmed" || b.status === "ongoing" || b.status === "return_requested") {
      return "";
    }
    return deskIconAction({
      className: "btn-cancel",
      attrs: 'data-booking-remove="' + b.id + '"',
      label: "Remove",
      title: "Remove from desk — full record is kept",
      src: NS.ui.actionIconPath("cancel-trip.png")
    });
  }

  function confirmRemoveBooking(bookingId, onDone) {
    var b = NS.domain.getBooking(bookingId);
    if (!b) {
      NS.ui.toast("Booking not found.", "err");
      return;
    }
    NS.ui
      .askYesNo(
        "Remove " +
          b.ref +
          " from the desk? It disappears from lists and sync, but the full booking record is kept for your files.",
        { title: "Remove booking", yes: "Remove", no: "Cancel" }
      )
      .then(function (ok) {
        if (!ok) return;
        var result = NS.domain.removeBookingFromDesk(bookingId, NS.security.getCsrf());
        if (result && typeof result.then === "function") {
          result
            .then(function () {
              NS.ui.toast("Booking removed from the desk. The full record is kept.", "ok");
              if (onDone) onDone();
            })
            .catch(function (err) {
              NS.ui.toast(err && err.message ? err.message : "Could not remove this booking.", "err");
            });
          return;
        }
        NS.ui.toast("Booking removed from the desk. The full record is kept.", "ok");
        if (onDone) onDone();
      });
  }

  function bookingFlowNote(b) {
    if (b.status === "confirmed" && b.startRequestedAt) {
      return '<p class="fineprint card-actions-note">Start requested. Approve it to begin the trip.</p>';
    }
    if (b.status === "confirmed") {
      return b.driveMode === "chauffeur"
        ? '<p class="fineprint card-actions-note">Paid and confirmed. The assigned driver starts the trip.</p>'
        : '<p class="fineprint card-actions-note">Paid and confirmed. The renter starts this self-drive trip.</p>';
    }
    if (b.status === "ongoing") {
      return '<p class="fineprint card-actions-note">Trip is ongoing. It completes when the vehicle is returned, or when you mark it complete.</p>';
    }
    if (b.status === "return_requested") {
      return '<p class="fineprint card-actions-note">Vehicle is back. Approve the return to complete the trip.</p>';
    }
    return "";
  }

  /* Chauffeur bookings: one field under the trip facts, listing only free drivers. */
  function driverAssignBarHtml(b) {
    if (b.driveMode !== "chauffeur" || !NS.auth.hasRole || !NS.auth.hasRole("staff")) return "";
    var currentDriver = b.driverDetailsId && NS.domain.getDriver ? NS.domain.getDriver(b.driverDetailsId) : null;
    var locked =
      b.status === "ongoing" ||
      b.status === "return_requested" ||
      b.status === "completed" ||
      b.status === "cancelled" ||
      b.status === "rejected";
    if (locked) {
      var lockedName = currentDriver ? currentDriver.fullName : "No driver was assigned";
      var lockedNote =
        b.status === "ongoing" || b.status === "return_requested"
          ? '<p class="fineprint booking-driver-lock-note">Driver is locked while the trip is ongoing.</p>'
          : "";
      return (
        '<div class="booking-driver-bar is-readonly">' +
        '<p class="booking-driver-readonly"><span>Assigned driver</span><strong>' +
        NS.security.escapeHtml(lockedName) +
        "</strong></p>" +
        lockedNote +
        "</div>"
      );
    }
    var driverPicker = NS.domain.availableDrivers ? NS.domain.availableDrivers(b.id).slice() : [];
    if (currentDriver && !driverPicker.some(function (d) { return d.id === currentDriver.id; })) {
      driverPicker.unshift(currentDriver);
    }
    var pickerOptions = driverPicker
      .map(function (d) {
        var label = d.fullName + (d.phone ? " · " + d.phone : "");
        return (
          '<option value="' +
          NS.security.escapeHtml(d.id) +
          '"' +
          (d.id === b.driverDetailsId ? " selected" : "") +
          ">" +
          NS.security.escapeHtml(label) +
          "</option>"
        );
      })
      .join("");
    var empty = !currentDriver && !pickerOptions;
    return (
      '<div class="booking-driver-bar' +
      (currentDriver ? "" : " is-empty") +
      '">' +
      '<label class="booking-driver-field">' +
      "<span>Assigned driver</span>" +
      '<select class="driver-assign-select" data-driver-assign="' +
      b.id +
      '" aria-label="Assigned driver for booking ' +
      NS.security.escapeHtml(b.ref) +
      '"' +
      (empty ? " disabled" : "") +
      ">" +
      (currentDriver ? "" : '<option value="">' + (empty ? "No driver is free" : "Choose a free driver") + "</option>") +
      pickerOptions +
      "</select></label></div>"
    );
  }

  function applyDriverAssignment(sel, after) {
    var assignId = sel.getAttribute("data-driver-assign");
    var driverId = sel.value;
    if (!driverId) {
      if (after) after();
      return;
    }
    var current = NS.domain.getBooking(assignId);
    if (current && (current.status === "ongoing" || current.status === "return_requested")) {
      NS.ui.toast("The assigned driver cannot be changed while the trip is ongoing.", "err");
      if (after) after();
      return;
    }
    if (current && current.driverDetailsId === driverId) return;
    sel.disabled = true;
    var pending;
    try {
      pending = NS.domain.setBookingDriver(assignId, driverId, NS.security.getCsrf());
    } catch (err) {
      NS.ui.toast(err.message, "err");
      sel.disabled = false;
      if (after) after();
      return;
    }
    Promise.resolve(pending).then(
      function (booking) {
        var driver = booking && NS.domain.getDriver ? NS.domain.getDriver(booking.driverDetailsId) : null;
        NS.ui.toast(
          driver ? driver.fullName + " is assigned to this booking." : "Driver assigned to this booking.",
          "ok"
        );
        if (after) after();
      },
      function (err) {
        NS.ui.toast((err && err.message) || "Could not save the driver.", "err");
        sel.disabled = false;
        if (after) after();
      }
    );
  }

  function resolveBookingLookup(idOrRef) {
    if (!idOrRef) return null;
    var direct = NS.domain.getBooking(idOrRef);
    if (direct) return direct;
    var list = NS.domain.allBookings ? NS.domain.allBookings() : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].ref === idOrRef) return list[i];
    }
    return null;
  }

  function adminBookingViewUrl(bookingId) {
    return "bookings.html?booking=" + encodeURIComponent(bookingId);
  }

  function expandBookingCard(card) {
    if (!card) return;
    card.classList.remove("is-collapsed");
    card.classList.add("is-expanded");
    var toggle = card.querySelector("[data-toggle-booking]");
    if (toggle) {
      toggle.setAttribute("aria-expanded", "true");
      toggle.textContent = "Show less";
    }
  }

  function captureBookingCardsState(host) {
    if (!host) return { expanded: {}, drivers: {} };
    var expanded = {};
    var drivers = {};
    host.querySelectorAll("[data-booking-card]").forEach(function (card) {
      var id = card.getAttribute("data-booking-card");
      if (!id) return;
      if (!card.classList.contains("is-collapsed")) expanded[id] = true;
      var sel = card.querySelector("[data-driver-assign]");
      if (sel) drivers[id] = sel.value;
    });
    return { expanded: expanded, drivers: drivers };
  }

  function restoreBookingCardsState(host, state) {
    if (!host || !state) return;
    host.querySelectorAll("[data-booking-card]").forEach(function (card) {
      var id = card.getAttribute("data-booking-card");
      if (!id) return;
      if (state.expanded[id]) expandBookingCard(card);
      var sel = card.querySelector("[data-driver-assign]");
      if (sel && Object.prototype.hasOwnProperty.call(state.drivers, id)) sel.value = state.drivers[id];
    });
  }

  function focusAdminBookingCard(host, idOrRef, options) {
    options = options || {};
    var booking = resolveBookingLookup(idOrRef);
    if (!booking || !host) return false;
    var escId =
      typeof CSS !== "undefined" && CSS.escape
        ? CSS.escape(booking.id)
        : String(booking.id).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    var card = host.querySelector('[data-booking-card="' + escId + '"]');
    if (!card) return false;
    expandBookingCard(card);
    card.classList.add("is-booking-focused");
    if (options.scroll !== false) {
      requestAnimationFrame(function () {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
    return true;
  }

  function activateBookingStatusTab(status) {
    var filter = document.getElementById("status-filter");
    if (!filter) return;
    var want = status || "";
    var tab = filter.querySelector('[data-status="' + want + '"]');
    if (!tab) tab = filter.querySelector('[data-status=""]');
    if (!tab) return;
    filter.querySelectorAll(".role-tab").forEach(function (btn) {
      var on = btn === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function inboxCardNavigate(e, host) {
    var hit = e.target && e.target.closest ? e.target : e.target && e.target.parentElement;
    if (!hit || !hit.closest) return false;
    if (hit.closest("button, a, input, select, textarea, label")) return false;
    var card = hit.closest("[data-booking-card]");
    if (!card || !host.contains(card)) return false;
    var id = card.getAttribute("data-booking-card");
    if (!id) return false;
    location.href = adminBookingViewUrl(id);
    return true;
  }

  /* Floating desk for a single booking — used from Inbox "Open desk". */
  function openBookingDeskModal(bookingId, onChanged) {
    var booking = NS.domain.getBooking(bookingId);
    if (!booking) {
      NS.ui.toast("Booking not found.", "err");
      return;
    }
    var old = document.getElementById("booking-desk-modal");
    if (old) old.remove();

    function paint() {
      booking = NS.domain.getBooking(bookingId);
      if (!booking) {
        modal.remove();
        NS.ui.toast("Booking not found.", "err");
        if (onChanged) onChanged();
        return;
      }
      var v = NS.domain.getVehicle(booking.vehicleId);
      var secondary = deskIconAction({
        className: "btn-ghost",
        attrs: 'data-id-photo="' + booking.id + '"',
        label: "View ID",
        src: DESK_ICON.id
      });
      if (NS.domain.cashlessReceipt && NS.domain.cashlessReceipt(booking)) {
        secondary +=
          '<button class="btn btn-ghost" type="button" data-pay-receipt="' +
          booking.id +
          '">View receipt</button>';
      }
      secondary += deskIconAction({
        className: "btn-ghost",
        attrs: 'data-contract-open="' + booking.id + '"',
        label: "View contract",
        src: DESK_ICON.contract
      });
      secondary += bookingDeskRemoveAction(booking);
      var primary = bookingDeskPrimaryActions(booking);
      dialog.innerHTML =
        '<div class="password-dialog-head">' +
        '<div><p class="eyebrow">Desk · Booking ' +
        NS.security.escapeHtml(booking.ref) +
        "</p><h2 id=\"booking-desk-title\">" +
        NS.security.escapeHtml(deskVehicleName(booking) || "Booking") +
        "</h2></div>" +
        '<button class="btn btn-ghost" type="button" data-desk-close aria-label="Close">Close</button>' +
        "</div>" +
        '<div class="card-badges" style="margin:0 0 0.75rem">' +
        checkFirstBadge(booking) +
        NS.ui.statusBadge(booking.status) +
        NS.ui.statusBadge(booking.paymentStatus) +
        "</div>" +
        bookingDetailList(booking) +
        driverAssignBarHtml(booking) +
        '<div class="card-actions" style="margin-top:1rem">' +
        bookingFlowNote(booking) +
        '<div class="card-actions-secondary">' +
        secondary +
        "</div>" +
        (primary ? '<div class="card-actions-primary">' + primary + "</div>" : "") +
        "</div>";
    }

    var modal = document.createElement("div");
    modal.id = "booking-desk-modal";
    modal.className = "password-modal";
    var dialog = document.createElement("article");
    dialog.className = "password-dialog booking-desk-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "booking-desk-title");
    modal.appendChild(dialog);
    paint();

    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-desk-close]")) {
        modal.remove();
        return;
      }
      var receiptId = deskAttr(e, "data-pay-receipt");
      if (receiptId) {
        var paid = NS.domain.getBooking(receiptId);
        var shot = paid && NS.domain.cashlessReceipt(paid);
        if (!shot) {
          NS.ui.toast("No cashless receipt is on file for this booking.", "err");
          return;
        }
        openPaymentReceipt(shot, paid.ref);
        return;
      }
      var idPhoto = deskAttr(e, "data-id-photo");
      if (idPhoto) {
        var idBooking = NS.domain.getBooking(idPhoto);
        if (!idBooking) {
          NS.ui.toast("Booking not found.", "err");
          return;
        }
        showBookingId(idBooking);
        return;
      }
      var acceptId = deskAttr(e, "data-accept-return");
      if (acceptId) {
        NS.ui
          .askYesNo("Approve this return? The trip will be marked complete, and the car and driver become free.", {
            title: "Approve return",
            yes: "Approve",
            no: "Cancel"
          })
          .then(function (ok) {
            if (!ok) return;
            try {
              NS.domain.acceptVehicleReturn(acceptId, NS.security.getCsrf());
              NS.ui.toast("Return approved. The trip is complete.", "ok");
              paint();
              if (onChanged) onChanged();
            } catch (err) {
              NS.ui.toast(err.message, "err");
            }
          });
        return;
      }
      var removeId = deskAttr(e, "data-booking-remove");
      if (removeId) {
        confirmRemoveBooking(removeId, function () {
          paint();
          if (onChanged) onChanged();
        });
        return;
      }
      var actBtn = e.target.closest ? e.target.closest("[data-act][data-id]") : null;
      var act = actBtn ? actBtn.getAttribute("data-act") : null;
      var id = actBtn ? actBtn.getAttribute("data-id") : null;
      if (!act || !id) return;
      if (actBtn.disabled || actBtn.getAttribute("aria-disabled") === "true") {
        NS.ui.toast("Record payment before approving this booking.", "err");
        return;
      }
      var target = NS.domain.getBooking(id);
      var occupantNow =
        target && NS.domain.ongoingBookingForVehicle
          ? NS.domain.ongoingBookingForVehicle(target.vehicleId, target.id)
          : null;
      var labels = {
        confirmed: occupantNow
          ? "This car is currently in use. Approve only if both renters have a valid ID on file? A confirmation email will be sent."
          : "Approve this booking? A confirmation email will be sent to the renter.",
        rejected: "Reject this booking? Keep this away from Approve — this cannot be undone from this screen.",
        ongoing: "Approve the start of this trip?",
        completed: "Complete this trip now? The car and driver become free."
      };
      NS.ui
        .askYesNo(labels[act] || "Save this booking edit?", {
          title: act === "rejected" ? "Reject booking" : act === "completed" ? "Complete trip" : act === "ongoing" ? "Approve start" : "Save edit",
          yes: act === "rejected" ? "Reject" : act === "completed" ? "Complete" : "Approve",
          no: "Cancel"
        })
        .then(function (ok) {
          if (!ok) return;
          try {
            NS.domain.setBookingStatus(id, act, NS.security.getCsrf());
            NS.ui.toast(
              act === "confirmed"
                ? "Booking approved. A confirmation email was sent to the renter."
                : act === "rejected"
                  ? "Booking rejected."
                  : act === "ongoing"
                    ? "Start approved. The trip is ongoing."
                    : act === "completed"
                      ? "Trip completed."
                      : "Booking updated.",
              "ok"
            );
            paint();
            if (onChanged) onChanged();
          } catch (err) {
            NS.ui.toast(err.message, "err");
          }
        });
    });

    modal.addEventListener("change", function (e) {
      var sel = e.target.closest("[data-driver-assign]");
      if (!sel || !modal.contains(sel)) return;
      applyDriverAssignment(sel, function () {
        paint();
        if (onChanged) onChanged();
      });
    });

    document.body.appendChild(modal);
  }

  /* Booking threads whose booking record is gone: rebuild what we can from the desk notice text. */
  function missingBookingDetailList(thread) {
    var esc = NS.security.escapeHtml;
    var first = (thread.messages || []).filter(function (m) {
      return /^New booking \S+ received\./.test(m.body || "");
    })[0];
    var m = first
      ? /^New booking (\S+) received\. (Chauffeur|Self-drive), pickup (.+?) on (\d{4}-\d{2}-\d{2})\. Payment: (\w+)\.(?: Notes: ([\s\S]*))?$/.exec(first.body)
      : null;
    var contact = [thread.customerName, thread.customerPhone, thread.customerEmail].filter(Boolean).map(esc).join(" · ");
    var rows = [
      ["Booking ID", esc(thread.bookingRef || (m && m[1]) || "—")],
      ["Customer", contact || "—"]
    ];
    if (m) {
      rows.push(
        ["Drive mode", esc(m[2])],
        ["Pick-up Location", esc(m[3])],
        ["Pick-up date", NS.ui.fmtDate(m[4])],
        ["Payment", esc(m[5].charAt(0).toUpperCase() + m[5].slice(1))]
      );
    }
    rows.push(["Status", "Not synced yet — other details are unavailable"]);
    if (m && m[6]) rows.push(["Notes", esc(m[6])]);
    return (
      '<ul class="booking-detail-list">' +
      rows
        .map(function (r) {
          return "<li><strong>" + r[0] + ":</strong> <span>" + r[1] + "</span></li>";
        })
        .join("") +
      "</ul>"
    );
  }

  function mountAdminNav() {
    var host = document.getElementById("admin-side");
    if (!host) return;
    var page = document.body.getAttribute("data-page");
    var me = NS.auth.current();
    var unread = 0;
    var returns = 0;
    try {
      unread = NS.domain.staffUnreadCount ? NS.domain.staffUnreadCount() : 0;
      returns = NS.domain.pendingReturns ? NS.domain.pendingReturns().length : 0;
    } catch (e) {
      unread = 0;
    }
    var isAdmin = NS.auth.hasRole("admin");
    function icon(d) {
      return (
        '<svg class="side-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
        d +
        "</svg>"
      );
    }
    function link(href, label, key, ico, count) {
      return (
        '<a class="side-link' +
        (page === key ? " active" : "") +
        '" href="' +
        href +
        '">' +
        ico +
        "<span>" +
        label +
        "</span>" +
        (count
          ? '<em class="nav-count">' + count + "</em>"
          : "") +
        "</a>"
      );
    }
    function group(title, html) {
      return '<div class="side-group"><p class="side-label">' + title + "</p>" + html + "</div>";
    }
    var desk =
      link("index.html", "Open Desk", "adminHome", icon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>')) +
      link("inbox.html", "Inbox", "adminInbox", icon('<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>'), unread) +
      link("bookings.html", "Bookings", "adminBookings", icon('<path d="M8 7V5h8v2"/><rect x="5" y="7" width="14" height="13" rx="2"/>'), returns) +
      link("payments.html", "Payments", "adminPayments", icon('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>'));
    var fleet =
      link("vehicles.html", "Vehicles", "adminVehicles", icon('<path d="M5 16h14l-1.5-7h-11z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/>')) +
      link("fleet-ops.html", "Registration & service", "adminFleetOps", icon('<path d="M12 3v4"/><circle cx="12" cy="14" r="7"/><path d="M12 11v3l2 2"/>')) +
      link("predictive-maintenance.html", "Predictive maintenance", "adminPredictiveMaintenance", icon('<path d="M4 18h16"/><path d="M6 15l3-4 3 2 5-7 2 2"/><circle cx="17" cy="6" r="1"/>')) +
      link("drivers.html", "Drivers", "adminDrivers", icon('<circle cx="12" cy="8" r="3"/><path d="M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5"/>'));
    var people = group(
      "People",
      link("customers.html", "Manage customers", "adminCustomers", icon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'))
    );
    var insights =
      link("reports.html", "Reports", "adminReports", icon('<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-6"/><path d="M12 16V8"/><path d="M16 16v-3"/>')) +
      link("activity-log.html", "Activity log", "adminActivityLog", icon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'));
    host.innerHTML =
      '<aside class="admin-side">' +
      '<div class="side-head">' +
      '<p class="eyebrow">' +
      (isAdmin ? "Admin" : "Rental-Incharge") +
      "</p>" +
      "<strong>" +
      NS.security.escapeHtml(me ? me.firstName + " " + me.lastName : "Desk") +
      "</strong>" +
      "<span>" +
      NS.security.escapeHtml(me ? me.email : "") +
      "</span></div>" +
      group("Desk", desk) +
      group("Fleet", fleet) +
      people +
      group("Insights", insights) +
      '<div class="side-foot">' +
      link(NS.routes.href("profile"), "My profile", "profile", icon('<circle cx="12" cy="8" r="3"/><path d="M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5"/>')) +
      "</div></aside>";
  }

  function adminHome() {
    mountAdminNav();
    function paintHome() {
    mountAdminNav();
    var r = NS.domain.report();
    var incoming = NS.domain.incomingBookings();
    var returns = NS.domain.pendingReturns();
    var unread = NS.domain.staffUnreadCount();
    document.getElementById("kpi-row").innerHTML =
      '<div class="stat"><span>' +
      incoming.length +
      "</span>incoming</div>" +
      '<div class="stat"><span>' +
      returns.length +
      "</span>returns</div>" +
      '<div class="stat"><span>' +
      unread +
      "</span>inbox</div>" +
      '<div class="stat"><span>' +
      NS.ui.peso(r.revenue) +
      "</span>paid revenue</div>";
    var shortcuts = document.getElementById("desk-shortcuts");
    if (shortcuts) {
      function jump(href, title, note) {
        return '<a class="desk-shortcut" href="' + href + '"><strong>' + title + "</strong><span>" + note + "</span></a>";
      }
      shortcuts.innerHTML =
        '<div class="shortcut-group"><p class="side-label">Desk</p><div class="shortcut-row">' +
        jump("index.html", "Open Desk", "This overview") +
        jump("bookings.html", "Bookings", "Confirm and complete trips") +
        jump("inbox.html", "Inbox", "Returns and incoming bookings") +
        jump("payments.html", "Payments", "Cash and cashless records") +
        "</div></div>" +
        '<div class="shortcut-group"><p class="side-label">People</p><div class="shortcut-row">' +
        jump("customers.html", "Manage customers", "Search, roles, and disable") +
        jump("drivers.html", "Drivers", "Chauffeur roster") +
        "</div></div>" +
        '<div class="shortcut-group"><p class="side-label">Fleet</p><div class="shortcut-row">' +
        jump("vehicles.html", "Fleet", "Cars, plates, and rates") +
        jump("predictive-maintenance.html", "Predictive maintenance", "Vehicle health checks") +
        jump("reports.html", "Reports", "Revenue and mix") +
        "</div></div>";
    }
    var split = document.getElementById("desk-home-split");
    if (split) split.classList.toggle("is-returns-empty", !returns.length);
    var recentHost = document.getElementById("admin-recent");
    var recentSorted = incoming.slice();
    recentHost.innerHTML =
      '<p class="section-summary">' + recentSorted.length + " incoming · first in, first out</p>" +
      (recentSorted.length
      ? recentSorted
          .slice(0, 8)
          .map(function (b) {
            var v = NS.domain.getVehicle(b.vehicleId);
            var u = NS.auth.userById(b.userId);
            var customer = u ? u.firstName + " " + u.lastName : "Customer";
            return (
              '<a class="queue-row" href="inbox.html">' +
              '<div class="queue-col queue-id">' +
              '<span class="queue-ref">' +
              NS.security.escapeHtml(b.ref) +
              "</span>" +
              '<span class="queue-meta">' +
              NS.security.escapeHtml(NS.domain.bookingQueueText(b)) +
              "</span>" +
              '<span class="queue-badges">' +
              NS.ui.statusBadge(b.status) +
              NS.ui.statusBadge(b.paymentStatus) +
              "</span></div>" +
              '<div class="queue-col queue-people">' +
              '<strong class="queue-anchor">' +
              NS.security.escapeHtml(customer) +
              "</strong>" +
              '<span class="queue-meta">' +
              NS.security.escapeHtml(deskVehicleName(b)) +
              "</span></div>" +
              '<div class="queue-col queue-go">' +
              '<span class="btn btn-ghost queue-open">Open</span>' +
              '<span class="queue-chevron" aria-hidden="true">›</span>' +
              "</div></a>"
            );
          })
          .join("")
      : "<p class='notice'>No incoming bookings yet. New customer bookings appear here.</p>");
    var returnsHost = document.getElementById("admin-returns");
    if (returnsHost) {
      // Overview is a read-only glance; the Inbox owns the interactive return workflow.
      returnsHost.classList.toggle("is-empty", !returns.length);
      returnsHost.innerHTML =
        '<p class="section-summary">' + returns.length + " waiting for the desk</p>" +
        (returns.length
        ? returns
            .slice()
            .sort(function (a, b) { return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")); })
            .slice(0, 8)
            .map(function (b) {
              var v = NS.domain.getVehicle(b.vehicleId);
              var u = NS.auth.userById(b.userId);
              var customer = u ? u.firstName + " " + u.lastName : "Customer";
              return (
                '<a class="queue-row" href="inbox.html">' +
                '<div class="queue-col queue-id">' +
                '<span class="queue-ref">' +
                NS.security.escapeHtml(b.ref) +
                "</span>" +
                '<span class="queue-badges">' +
                NS.ui.statusBadge(b.status) +
                "</span></div>" +
                '<div class="queue-col queue-people">' +
                '<strong class="queue-anchor">' +
                NS.security.escapeHtml(customer) +
                "</strong>" +
                '<span class="queue-meta">' +
                NS.security.escapeHtml(deskVehicleName(b)) +
                (b.dropoff ? " · " + NS.security.escapeHtml(b.dropoff) : "") +
                "</span></div>" +
                '<div class="queue-col queue-go">' +
                '<span class="btn btn-ghost queue-open">Open</span>' +
                '<span class="queue-chevron" aria-hidden="true">›</span>' +
                "</div></a>"
              );
            })
            .join("")
        : '<div class="empty-state empty-state-compact" role="status">' +
            '<span class="empty-state-mark" aria-hidden="true"></span>' +
            "<p><strong>No returns waiting</strong></p>" +
            "<p class=\"fineprint\">Return requests will show here.</p>" +
            "</div>");
    }
    }
    paintHome();
    NS.pages.onSynced = paintHome;
  }

  function adminVehicles() {
    mountAdminNav();
    var desk = document.getElementById("vehicle-desk");
    if (!desk) return;
    var isAdmin = NS.auth.hasRole("admin");
    var canManage = NS.auth.hasRole("staff");
    var form = document.getElementById("vehicle-form");
    var editor = document.getElementById("vehicle-editor");
    var formTitle = document.getElementById("vehicle-form-title");
    var grid = document.getElementById("vehicle-fleet-grid");
    var stats = document.getElementById("fleet-stats");
    var heroActions = document.getElementById("fleet-hero-actions");
    var filterStatus = document.getElementById("fleet-filter");
    var filterType = document.getElementById("fleet-type-filter");
    var imageInput = document.getElementById("vehicle-image-input");
    var imagePreview = document.getElementById("vehicle-image-preview");
    var imagePick = document.getElementById("vehicle-image-pick");
    var imageClear = document.getElementById("vehicle-image-clear");
    var imageStatus = document.getElementById("vehicle-image-status");

    if (heroActions) {
      heroActions.innerHTML = canManage
        ? '<button class="btn btn-gold" type="button" id="fleet-add-btn">Add vehicle</button>' +
          '<a class="btn btn-ghost" href="fleet-ops.html">Fleet ops</a>'
        : '<a class="btn btn-ghost" href="fleet-ops.html">View fleet ops</a>';
    }

    function setImageStatus(message) {
      if (imageStatus) imageStatus.textContent = message || "";
    }

    function showVehiclePhoto(src) {
      if (!form) return;
      form.image.value = src || "";
      if (imagePreview) {
        if (src) {
          imagePreview.classList.remove("is-empty");
          imagePreview.innerHTML =
            '<img src="' + NS.security.escapeHtml(src) + '" alt="Vehicle photo preview">';
        } else {
          imagePreview.classList.add("is-empty");
          imagePreview.textContent = "No photo yet";
        }
      }
      if (imageClear) imageClear.hidden = !src;
      if (imagePick) imagePick.textContent = src ? "Replace photo" : "Upload photo";
    }

    function clearVehiclePhoto() {
      if (imageInput) imageInput.value = "";
      showVehiclePhoto("");
      setImageStatus("");
    }

    function liveVehicleStatus(vehicleId) {
      if (!vehicleId) return "available";
      if (NS.domain.vehicleIsBusy && NS.domain.vehicleIsBusy(vehicleId)) return "rented";
      return NS.domain.vehicleAvailability(vehicleId) || "available";
    }

    function fillStatusOptions(vehicleId) {
      var sel = document.getElementById("vehicle-status") || (form && form.elements.status);
      if (!sel) return;
      var current = liveVehicleStatus(vehicleId);
      var rented = current === "rented";
      sel.innerHTML =
        '<option value="available">Available</option>' +
        '<option value="rented"' +
        (rented ? "" : " disabled") +
        ">Currently rented</option>" +
        '<option value="maintenance">Under maintenance</option>';
      sel.value = rented ? "rented" : current === "maintenance" ? "maintenance" : "available";
      if (sel.value !== "rented" && rented) {
        sel.querySelector('option[value="rented"]').selected = true;
      }
    }

    function openEditor(v) {
      if (!canManage || !editor || !form) return;
      editor.hidden = false;
      NS.ui.bindCsrf(form);
      if (v) {
        formTitle.textContent = "Edit vehicle";
        form.vehicleId.value = v.id;
        form.name.value = v.name;
        form.brand.value = v.brand;
        form.model.value = v.model;
        form.year.value = v.year;
        form.yearPurchased.value = v.yearPurchased || v.year;
        form.mileage.value = v.mileage || 0;
        form.type.value = v.type;
        form.transmission.value = v.transmission;
        form.fuel.value = v.fuel;
        form.seats.value = v.seats;
        form.luggage.value = v.luggage;
        form.dailyRate.value = v.dailyRate;
        form.plate.value = v.plate;
        showVehiclePhoto(v.image || "");
        setImageStatus(v.image ? "Current photo loaded." : "");
        form.description.value = v.description || "";
        form.features.value = (v.features || []).join(", ");
        fillStatusOptions(v.id);
      } else {
        formTitle.textContent = "Add vehicle";
        form.reset();
        form.vehicleId.value = "";
        fillStatusOptions("");
        clearVehiclePhoto();
        NS.ui.bindCsrf(form);
      }
      editor.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function closeEditor() {
      if (!editor || !form) return;
      editor.hidden = true;
      form.reset();
      form.vehicleId.value = "";
      clearVehiclePhoto();
      NS.ui.bindCsrf(form);
    }

    function renderStats(list, stateOf) {
      if (!stats) return;
      function count(state) {
        return list.filter(function (v) {
          return stateOf[v.id] === state;
        }).length;
      }
      stats.innerHTML =
        '<div class="stat"><span>' +
        list.length +
        "</span>vehicles</div>" +
        '<div class="stat"><span>' +
        count("available") +
        "</span>available</div>" +
        '<div class="stat"><span>' +
        count("reserved") +
        "</span>reserved</div>" +
        '<div class="stat"><span>' +
        count("rented") +
        "</span>currently rented</div>" +
        '<div class="stat"><span>' +
        count("maintenance") +
        "</span>under maintenance</div>";
    }

    function render() {
      if (!grid) return;
      var all = NS.domain.vehicles();
      var stateOf = {};
      all.forEach(function (v) {
        stateOf[v.id] = NS.domain.vehicleAvailability(v.id);
      });
      renderStats(all, stateOf);
      var statusVal = filterStatus ? filterStatus.value : "";
      var typeVal = filterType ? filterType.value : "";
      var list = all.filter(function (v) {
        if (statusVal && stateOf[v.id] !== statusVal) return false;
        if (typeVal && v.type !== typeVal) return false;
        return true;
      });
      grid.innerHTML = list.length
        ? list
            .map(function (v) {
              var prediction = NS.domain.predictionForVehicle
                ? NS.domain.predictionForVehicle(v.id)
                : null;
              var pct = prediction && prediction.probability !== null
                ? Math.round(prediction.probability * 100)
                : null;
              var tone = pct === null ? "" : pct >= 50 ? "is-high" : pct >= 25 ? "is-mid" : "is-ok";
              return (
                '<article class="fleet-photo-card">' +
                '<div class="fleet-photo-media">' +
                (v.image
                  ? '<img src="' +
                    NS.security.escapeHtml(v.image) +
                    '" alt="' +
                    NS.security.escapeHtml(v.name) +
                    '">'
                  : '<div class="fleet-photo-empty">No photo</div>') +
                '<span class="fleet-photo-pct ' +
                tone +
                '"><strong>' +
                (pct === null ? "—" : pct + "%") +
                "</strong><em>Maintenance Risk</em></span>" +
                '<span class="badge badge-' + stateOf[v.id] + '">' +
                NS.domain.AVAILABILITY_LABELS[stateOf[v.id]] +
                "</span>" +
                "</div>" +
                '<div class="fleet-photo-body">' +
                "<h3>" +
                NS.security.escapeHtml(v.name) +
                "</h3>" +
                "<p>" +
                NS.security.escapeHtml(v.plate) +
                " · " +
                NS.security.escapeHtml(v.type) +
                " · " +
                NS.ui.peso(v.dailyRate) +
                "/day</p>" +
                (canManage
                  ? '<div class="btn-row"><button class="btn btn-ghost" type="button" data-edit="' +
                    v.id +
                    '">Edit</button>' +
                    (isAdmin
                      ? '<button class="btn btn-ghost" type="button" data-del="' + v.id + '">Remove</button>'
                      : "") +
                    "</div>"
                  : "") +
                "</div></article>"
              );
            })
            .join("")
        : "<p class='notice'>No vehicles match those filters.</p>";
    }

    if (!canManage && editor) editor.hidden = true;

    if (canManage && form) {
      NS.ui.bindCsrf(form);
      var addBtn = document.getElementById("fleet-add-btn");
      if (addBtn) addBtn.addEventListener("click", function () {
        openEditor(null);
      });
      var cancelBtn = document.getElementById("vehicle-form-cancel");
      if (cancelBtn) {
        cancelBtn.outerHTML = NS.ui.iconAction({
          className: "btn-ghost",
          id: "vehicle-form-cancel",
          label: "Close",
          src: NS.ui.actionIconPath("close-contract.png"),
          attrs: 'type="button"'
        });
        cancelBtn = document.getElementById("vehicle-form-cancel");
        cancelBtn.addEventListener("click", closeEditor);
      }
      var resetBtn = document.getElementById("vehicle-form-reset");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          form.reset();
          form.vehicleId.value = "";
          formTitle.textContent = "Add vehicle";
          fillStatusOptions("");
          clearVehiclePhoto();
          NS.ui.bindCsrf(form);
        });
      }
      if (imagePick && imageInput) {
        imagePick.addEventListener("click", function () {
          imageInput.click();
        });
      }
      if (imagePreview && imageInput) {
        imagePreview.addEventListener("click", function () {
          imageInput.click();
        });
      }
      if (imageClear) {
        imageClear.addEventListener("click", function () {
          clearVehiclePhoto();
          setImageStatus("Photo removed.");
        });
      }
      if (imageInput) {
        imageInput.addEventListener("change", function () {
          var file = imageInput.files && imageInput.files[0];
          if (!file) return;
          setImageStatus("Reading photo…");
          var read = NS.ui.readLicensePhoto || NS.ui.readIdPhoto;
          read(file, function (err, dataUrl) {
            if (err) {
              showVehiclePhoto(form.image.value || "");
              setImageStatus(err.message);
              return;
            }
            showVehiclePhoto(dataUrl);
            setImageStatus("Photo attached.");
          });
        });
      }
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var vehicleId = form.vehicleId.value || "";
        var isEdit = !!vehicleId;
        var currentAvail = liveVehicleStatus(vehicleId);
        var statusEl = document.getElementById("vehicle-status") || form.elements.status;
        var nextStatus = statusEl ? statusEl.value : "available";
        var releasing = currentAvail === "rented" && nextStatus === "available";
        if (nextStatus === "rented" && currentAvail === "rented") nextStatus = "available";
        if (nextStatus === "rented") {
          NS.ui.toast("Choose Available to free this car, or Under maintenance.", "err");
          return;
        }
        var prompt = releasing
          ? "This car is currently rented. Set it to Available now? The active booking will be closed."
          : isEdit
            ? "Save these vehicle edits?"
            : "Save this new vehicle?";
        NS.ui
          .askYesNo(prompt, { title: "Save vehicle", yes: "Yes", no: "No" })
          .then(function (ok) {
            if (!ok) return;
            try {
              if (releasing) {
                NS.domain.releaseVehicleToAvailable(vehicleId, form.csrf.value);
                NS.ui.bindCsrf(form);
              }
              NS.domain.saveVehicle(
                {
                  id: vehicleId || undefined,
                  name: form.name.value,
                  brand: form.brand.value,
                  model: form.model.value,
                  year: form.year.value,
                  yearPurchased: form.yearPurchased.value,
                  mileage: form.mileage.value,
                  type: form.type.value,
                  transmission: form.transmission.value,
                  fuel: form.fuel.value,
                  seats: form.seats.value,
                  luggage: form.luggage.value,
                  dailyRate: form.dailyRate.value,
                  plate: form.plate.value,
                  image: form.image.value,
                  description: form.description.value,
                  features: form.features.value.split(","),
                  status: nextStatus
                },
                form.csrf.value
              );
              closeEditor();
              render();
              NS.ui.toast(
                releasing ? "Vehicle set to Available. Active booking closed." : "Fleet updated.",
                "ok"
              );
            } catch (err) {
              NS.ui.bindCsrf(form);
              NS.ui.toast(err.message, "err");
            }
          });
      });
    }

    if (grid) {
      grid.addEventListener("click", function (e) {
        var edit = e.target.getAttribute("data-edit");
        var del = e.target.getAttribute("data-del");
        if (edit) {
          openEditor(NS.domain.getVehicle(edit));
        }
        if (del) {
          NS.ui.askYesNo("Remove this vehicle from the fleet?", { title: "Save edit" }).then(function (ok) {
            if (!ok) return;
            try {
              NS.domain.removeVehicle(del, NS.security.getCsrf());
              if (form && form.vehicleId.value === del) closeEditor();
              render();
              NS.ui.toast("Vehicle removed.", "ok");
            } catch (err) {
              NS.ui.toast(err.message, "err");
            }
          });
        }
      });
    }

    if (filterStatus) filterStatus.addEventListener("change", render);
    if (filterType) filterType.addEventListener("change", render);
    render();
  }

  var ID_PHOTO_RE = /^data:image\/(jpeg|jpg|png|webp);base64,/i;

  function dayField(value) {
    if (!value) return "";
    return String(value).slice(0, 10);
  }

  /* Server document wins for photos and typed ID fields so a stale local copy cannot hide them. */
  function identityFromDocument(info, doc) {
    var out = Object.assign({}, info || {});
    if (!doc) return out;
    if (doc.license_photo) out.licensePhoto = doc.license_photo;
    if (doc.id_photo) out.idPhoto = doc.id_photo;
    if (doc.parent_id_photo) out.parentIdPhoto = doc.parent_id_photo;
    if (doc.license_name) {
      out.licenseName = doc.license_name;
      if (!out.fullName) out.fullName = doc.license_name;
    }
    if (doc.license_no) {
      out.licenseNo = doc.license_no;
      out.license_no = doc.license_no;
    }
    if (doc.license_expiry) {
      out.licenseExpiry = dayField(doc.license_expiry);
      out.license_expiry = out.licenseExpiry;
    }
    if (doc.dl_codes) {
      out.dl_codes = doc.dl_codes;
      out.licenseClass = doc.dl_codes;
    }
    if (doc.license_address) {
      out.licenseAddress = doc.license_address;
      if (!out.address) out.address = doc.license_address;
    }
    if (doc.id_type) out.idType = doc.id_type;
    if (doc.id_number) out.idNumber = doc.id_number;
    if (doc.id_expiry) out.idExpiry = dayField(doc.id_expiry);
    if (doc.birthdate) out.birthdate = dayField(doc.birthdate);
    return out;
  }

  function idPhotos(info) {
    var shots = [];
    function add(label, src) {
      var photo = typeof src === "string" ? src.trim() : "";
      if (photo && ID_PHOTO_RE.test(photo)) shots.push({ label: label, src: photo });
    }
    add("Driver's license, front", info.licensePhoto);
    add("Driver's license, back", info.licenseBack);
    add(info.idType ? info.idType : "Government ID", info.idPhoto);
    add("Parent / guardian ID", info.parentIdPhoto);
    return shots;
  }

  function rememberDriverInfo(booking, info) {
    if (!booking || !booking.id || !info) return;
    var all = NS.domain.allBookings();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === booking.id) {
        all[i].driverInfo = Object.assign({}, all[i].driverInfo || {}, info);
        booking.driverInfo = all[i].driverInfo;
        break;
      }
    }
    if (NS.store) NS.store.set("bookings", all);
  }

  function openIdCheck(booking, info) {
    var old = document.getElementById("id-check-modal");
    if (old) old.remove();
    var esc = NS.security.escapeHtml;
    var modal = document.createElement("div");
    modal.id = "id-check-modal";
    modal.className = "password-modal";
    var fields = [];
    function add(label, value) {
      if (value) fields.push("<li><strong>" + esc(label) + ":</strong> <span>" + esc(value) + "</span></li>");
    }
    add("Name on ID", info.licenseName || info.fullName);
    add("License number", info.licenseNo || info.license_no);
    add("License expiry", info.licenseExpiry || info.license_expiry);
    add("Address on ID", info.licenseAddress || info.address);
    add("DL codes", info.dl_codes || info.licenseClass);
    add("Restrictions", info.restrictions);
    add("ID type", info.idType);
    add("ID number", info.idNumber);
    if (info.idType) add("Expiry date", info.idExpiry || "Not on file");
    var shots = idPhotos(info);
    modal.innerHTML =
      '<article class="password-dialog id-check-dialog" role="dialog" aria-modal="true" aria-labelledby="id-check-title">' +
      '<div class="password-dialog-head"><h2 id="id-check-title">ID check · ' +
      esc(booking.ref || booking.id) +
      '</h2><button class="btn btn-ghost" type="button" data-id-close>Close</button></div>' +
      '<div class="id-check-layout"><div class="id-check-photos"></div><div><p class="eyebrow">Typed details</p>' +
      (fields.length
        ? '<ul class="booking-detail-list">' + fields.join("") + "</ul>"
        : '<p class="fineprint">No ID details were saved with this booking.</p>') +
      "</div></div></article>";
    var photos = modal.querySelector(".id-check-photos");
    if (!shots.length) {
      photos.innerHTML =
        '<p class="fineprint">No ID photo is on file for this booking. If the customer just uploaded one, wait for the booking to finish saving, then open View ID again. Otherwise check the physical ID at pick-up.</p>';
    } else {
      shots.forEach(function (shot) {
        var fig = document.createElement("figure");
        fig.className = "id-check-photo";
        var cap = document.createElement("figcaption");
        cap.textContent = shot.label;
        var img = document.createElement("img");
        img.alt = shot.label;
        img.src = shot.src;
        fig.appendChild(cap);
        fig.appendChild(img);
        photos.appendChild(fig);
      });
    }
    function close() {
      modal.remove();
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-id-close]")) close();
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(modal);
  }

  function resolveBookingApiId(booking) {
    if (!booking) return null;
    if (booking.apiId != null && booking.apiId !== "") return booking.apiId;
    if (!booking.ref) return null;
    var match = NS.domain.allBookings().filter(function (b) {
      return b.apiId != null && b.ref === booking.ref && b.id !== booking.id;
    })[0];
    return match ? match.apiId : null;
  }

  function showBookingId(booking) {
    var info = Object.assign({}, booking.driverInfo || {});
    var apiId = resolveBookingApiId(booking);
    if (!apiId || !NS.api) {
      openIdCheck(booking, info);
      if (!apiId) {
        NS.ui.toast(
          "This booking is a local-only copy (common with old demo data). Refresh the page to load synced bookings, then open View ID on one of those.",
          "err"
        );
      }
      return;
    }
    var me = NS.auth.current() || {};
    var role = String(me.role || "").toLowerCase();
    if (role !== "admin" && role !== "staff") {
      openIdCheck(booking, info);
      NS.ui.toast("Sign in as admin or staff to load the saved ID photo.", "err");
      return;
    }
    function load() {
      return NS.api.get("/bookings/" + encodeURIComponent(apiId) + "/id-document", {
        query: { viewer_role: role },
        timeoutMs: 60000
      });
    }
    NS.ui.toast("Loading the saved ID…", "ok");
    load()
      .catch(function (err) {
        if (err && err.status >= 400 && err.status < 500) throw err;
        return load();
      })
      .then(
        function (res) {
          var merged = identityFromDocument(info, res && res.document);
          rememberDriverInfo(booking, merged);
          openIdCheck(booking, merged);
          if (!idPhotos(merged).length) {
            NS.ui.toast("ID details loaded, but no photo is stored for this booking.", "err");
          }
        },
        function (err) {
          openIdCheck(booking, info);
          var reason =
            err && err.status === 403
              ? "Only admin or staff can view renter IDs."
              : err && err.status === 404
                ? "This booking is not synced yet."
                : (err && err.message) || "Could not reach iDrive right now.";
          NS.ui.toast("Could not load the saved ID photo (" + reason + "). Showing what is on this browser.", "err");
        }
      );
  }

  function adminBookings() {
    mountAdminNav();
    var host = document.getElementById("admin-bookings");
    var focusBookingId = NS.ui.qs("booking");
    var focusFilterSynced = false;
    function selectedStatus() {
      var active = document.querySelector("#status-filter .role-tab.active");
      return active ? active.getAttribute("data-status") || "" : "";
    }
    function render() {
      var uiState = captureBookingCardsState(host);
      var filter = selectedStatus();
      var list = NS.domain.allBookings().filter(function (b) {
        return !filter || b.status === filter;
      });
      host.innerHTML = list
        .map(function (b) {
          var v = NS.domain.getVehicle(b.vehicleId);
          var u = NS.auth.userById(b.userId);
          var occupant = NS.domain.ongoingBookingForVehicle
            ? NS.domain.ongoingBookingForVehicle(b.vehicleId, b.id)
            : null;
          var bothIds = !!(occupant && b.status === "pending");
          var note = "";
          var secondary = "";
          var primary = "";
          if (bothIds) {
            note =
              '<p class="fineprint card-actions-note">Car is on trip ' +
              NS.security.escapeHtml(occupant.ref) +
              ". Both renters need a valid ID before you can approve.</p>";
            secondary += deskIconAction({
              className: "btn-ghost",
              attrs: 'data-id-photo="' + occupant.id + '"',
              label: "View current renter ID",
              src: DESK_ICON.id
            });
          }
          secondary += deskIconAction({
            className: "btn-ghost",
            attrs: 'data-id-photo="' + b.id + '"',
            label: "View ID",
            src: DESK_ICON.id
          });
          if (NS.domain.cashlessReceipt && NS.domain.cashlessReceipt(b)) {
            secondary +=
              '<button class="btn btn-ghost" type="button" data-pay-receipt="' +
              b.id +
              '">View receipt</button>';
          }
          secondary += deskIconAction({
            className: "btn-ghost",
            attrs: 'data-contract-open="' + b.id + '"',
            label: "View contract",
            src: DESK_ICON.contract
          });
          secondary += bookingDeskRemoveAction(b);
          primary = bookingDeskPrimaryActions(b);
          return (
            '<article class="booking-card booking-card-stacked is-collapsed" data-booking-card="' +
            NS.security.escapeHtml(b.id) +
            '"><div><p class="eyebrow">Booking ' +
            NS.security.escapeHtml(b.ref) +
            "</p><h3>" +
            NS.security.escapeHtml(deskVehicleName(b)) +
            "</h3>" +
            '<p class="fineprint booking-sent-line">Sent ' +
            NS.security.escapeHtml(
              NS.ui.fmtDateTime
                ? NS.ui.fmtDateTime(b.createdAt || b.dateReserve || b.updatedAt)
                : b.createdAt || "—"
            ) +
            "</p>" +
            '<div class="booking-card-extra">' +
            bookingDetailList(b) +
            "</div></div><div class=\"card-badges\">" +
            checkFirstBadge(b) +
            NS.ui.statusBadge(b.status) +
            NS.ui.statusBadge(b.paymentStatus) +
            "</div>" +
            '<div class="booking-card-extra">' +
            driverAssignBarHtml(b) +
            "</div>" +
            '<div class="card-actions booking-card-extra">' +
            bookingFlowNote(b) +
            note +
            '<div class="card-actions-secondary">' +
            secondary +
            "</div>" +
            (primary
              ? '<div class="card-actions-primary">' + primary + "</div>"
              : "") +
            "</div>" +
            '<button class="btn btn-ghost booking-card-toggle" type="button" data-toggle-booking aria-expanded="false">Show more</button>' +
            "</article>"
          );
        })
        .join("");
      restoreBookingCardsState(host, uiState);
      if (focusBookingId) {
        var target = resolveBookingLookup(focusBookingId);
        if (!target) {
          focusBookingId = null;
          return;
        }
        if (target && !focusFilterSynced && filter && target.status !== filter) {
          focusFilterSynced = true;
          activateBookingStatusTab(target.status);
          render();
          return;
        }
        if (focusAdminBookingCard(host, focusBookingId)) {
          focusBookingId = null;
        } else if (target && focusFilterSynced) {
          NS.ui.toast("Booking is not on this list right now.", "err");
          focusBookingId = null;
        }
      }
    }
    document.getElementById("status-filter").addEventListener("click", function (e) {
      var tab = e.target.closest(".role-tab");
      if (!tab || !document.getElementById("status-filter").contains(tab)) return;
      document.querySelectorAll("#status-filter .role-tab").forEach(function (btn) {
        var on = btn === tab;
        btn.classList.toggle("active", on);
        btn.setAttribute("aria-selected", on ? "true" : "false");
      });
      render();
    });
    host.addEventListener("click", function (e) {
      var toggle = e.target.closest("[data-toggle-booking]");
      if (toggle && host.contains(toggle)) {
        var card = toggle.closest("[data-booking-card]");
        if (!card) return;
        var open = card.classList.toggle("is-collapsed") === false;
        card.classList.toggle("is-expanded", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.textContent = open ? "Show less" : "Show more";
        return;
      }
      var receiptId = deskAttr(e, "data-pay-receipt");
      if (receiptId) {
        var paid = NS.domain.getBooking(receiptId);
        var shot = paid && NS.domain.cashlessReceipt(paid);
        if (!shot) {
          NS.ui.toast("No cashless receipt is on file for this booking.", "err");
          return;
        }
        openPaymentReceipt(shot, paid.ref);
        return;
      }
      var idPhoto = deskAttr(e, "data-id-photo");
      if (idPhoto) {
        var booking = NS.domain.getBooking(idPhoto);
        if (!booking) {
          NS.ui.toast("Booking not found.", "err");
          return;
        }
        showBookingId(booking);
        return;
      }
      var acceptId = deskAttr(e, "data-accept-return");
      if (acceptId) {
        NS.ui
          .askYesNo("Approve this return? The trip will be marked complete, and the car and driver become free.", {
            title: "Approve return",
            yes: "Approve",
            no: "Cancel"
          })
          .then(function (ok) {
            if (!ok) return;
            try {
              NS.domain.acceptVehicleReturn(acceptId, NS.security.getCsrf());
              render();
              NS.ui.toast("Return approved. The trip is complete.", "ok");
            } catch (err) {
              NS.ui.toast(err.message, "err");
            }
          });
        return;
      }
      var removeId = deskAttr(e, "data-booking-remove");
      if (removeId) {
        confirmRemoveBooking(removeId, render);
        return;
      }
      var actBtn = e.target.closest ? e.target.closest("[data-act][data-id]") : null;
      var act = actBtn ? actBtn.getAttribute("data-act") : null;
      var id = actBtn ? actBtn.getAttribute("data-id") : null;
      if (!act) return;
      if (actBtn.disabled || actBtn.getAttribute("aria-disabled") === "true") {
        NS.ui.toast("Record payment before approving this booking.", "err");
        return;
      }
      var target = NS.domain.getBooking(id);
      var occupantNow =
        target && NS.domain.ongoingBookingForVehicle
          ? NS.domain.ongoingBookingForVehicle(target.vehicleId, target.id)
          : null;
      var labels = {
        confirmed: occupantNow
          ? "This car is currently in use. Approve only if both renters have a valid ID on file? A confirmation email will be sent."
          : "Approve this booking? A confirmation email will be sent to the renter.",
        rejected: "Reject this booking? Keep this away from Approve — this cannot be undone from this screen.",
        ongoing: "Approve the start of this trip?",
        completed: "Complete this trip now? The car and driver become free."
      };
      NS.ui.askYesNo(labels[act] || "Save this booking edit?", {
        title: act === "rejected" ? "Reject booking" : act === "completed" ? "Complete trip" : act === "ongoing" ? "Approve start" : "Save edit",
        yes: act === "rejected" ? "Reject" : act === "completed" ? "Complete" : "Approve",
        no: "Cancel"
      }).then(function (ok) {
        if (!ok) return;
        try {
          NS.domain.setBookingStatus(id, act, NS.security.getCsrf());
          render();
          NS.ui.toast(
            act === "confirmed"
              ? "Booking approved. A confirmation email was sent to the renter."
              : act === "rejected"
                ? "Booking rejected."
                : act === "ongoing"
                  ? "Start approved. The trip is ongoing."
                  : act === "completed"
                    ? "Trip completed."
                    : "Booking updated.",
            "ok"
          );
        } catch (err) {
          NS.ui.toast(err.message, "err");
        }
      });
    });
    host.addEventListener("change", function (e) {
      var sel = e.target.closest("[data-driver-assign]");
      if (!sel || !host.contains(sel)) return;
      applyDriverAssignment(sel, render);
    });
    render();
    NS.pages.onSynced = function () {
      mountAdminNav();
      render();
    };
  }

  function adminCustomers() {
    mountAdminNav();
    var isAdmin = NS.auth.hasRole("admin");
    var host = document.getElementById("user-panels");
    var tabs = document.getElementById("user-tabs");
    var search = document.getElementById("user-search");
    if (!host) return;
    var roles = isAdmin
      ? [
          { id: "admin", label: "Admin" },
          { id: "staff", label: "Staff" },
          { id: "customer", label: "Customer" },
          { id: "driver", label: "Driver" }
        ]
      : [{ id: "customer", label: "Customer" }];
    var activeRole = roles[0].id;

    function matches(u, query) {
      if (!query) return true;
      return (u.firstName + " " + u.lastName).toLowerCase().indexOf(query) !== -1;
    }

    function render() {
      var query = search ? search.value.trim().toLowerCase() : "";
      var people = NS.auth.listUsers();
      if (tabs) {
        tabs.innerHTML = roles
          .map(function (role) {
            var count = people.filter(function (u) {
              return u.role === role.id && matches(u, query);
            }).length;
            return (
              '<button type="button" class="role-tab' +
              (role.id === activeRole ? " active" : "") +
              '" data-role="' +
              role.id +
              '">' +
              role.label +
              " (" +
              count +
              ")</button>"
            );
          })
          .join("");
      }
      var rows = people.filter(function (u) {
        return u.role === activeRole && matches(u, query);
      });
      host.innerHTML =
        '<p class="section-summary">' +
        rows.length +
        " " +
        activeRole +
        (query ? " matching “" + NS.security.escapeHtml(search.value.trim()) + "”" : "") +
        ". Search checks every role tab.</p>" +
        '<table class="table users-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
        (rows.length
          ? rows
              .map(function (u) {
                var action = '<div class="user-row-actions">';
                if (u.role !== "admin") {
                  action +=
                    '<button class="btn btn-ghost user-row-btn" data-id="' +
                    u.id +
                    '" data-status="' +
                    (u.status === "active" ? "disabled" : "active") +
                    '">' +
                    (u.status === "active" ? "Disable" : "Enable") +
                    "</button>";
                }
                if (u.role === "customer") {
                  action +=
                    '<button class="btn btn-risk user-row-btn" data-flag="' +
                    u.id +
                    '">' +
                    (u.isBadRenter ? "Update" : "Bad renter") +
                    "</button>";
                }
                action += "</div>";
                if (u.role === "admin") action = "";
                var badge = u.isBadRenter ? " " + NS.ui.statusBadge("bad_renter") : "";
                var why = u.isBadRenter && u.badRenterReason
                  ? '<p class="fineprint">Labeled ' +
                    NS.security.escapeHtml(u.badRenterLabeledAt ? String(u.badRenterLabeledAt).slice(0, 10) : "") +
                    ": " +
                    NS.security.escapeHtml(u.badRenterReason) +
                    "</p>"
                  : "";
                return (
                  '<tr><td class="customer-cell">' +
                  NS.ui.avatarHtml(u, "sm") +
                  "<span>" +
                  NS.security.escapeHtml(u.firstName + " " + u.lastName) +
                  badge +
                  why +
                  "</span></td><td>" +
                  NS.security.escapeHtml(u.email) +
                  "</td><td>" +
                  NS.security.escapeHtml(u.phone) +
                  "</td><td>" +
                  NS.security.escapeHtml(u.role) +
                  "</td><td>" +
                  NS.ui.statusBadge(u.status) +
                  "</td><td>" +
                  action +
                  "</td></tr>"
                );
              })
              .join("")
          : '<tr><td colspan="6">No users in this role.</td></tr>') +
        "</tbody></table>" +
        (activeRole === "customer" ? '<div id="data-request-panel" class="panel" style="margin-top:1rem"></div>' : "");
    }
    if (tabs) {
      tabs.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-role]");
        if (!btn) return;
        activeRole = btn.getAttribute("data-role");
        render();
      });
    }
    if (search) search.addEventListener("input", render);
    host.addEventListener("click", function (e) {
      var flagBtn = e.target.closest("[data-flag]");
      if (flagBtn) {
        var flagId = flagBtn.getAttribute("data-flag");
        var target = NS.auth.listUsers().filter(function (u) {
          return u.id === flagId;
        })[0];
        NS.ui.askBadRenterReason(target || { id: flagId }).then(function (reason) {
          if (!reason) return;
          var staff = NS.auth.current();
          Promise.resolve()
            .then(function () {
              return NS.domain.flagBadRenter(flagId, reason, staff);
            })
            .then(
              function () {
                render();
                NS.ui.toast("Renter labeled. The reason was sent to their Inbox.", "ok");
              },
              function (err) {
                NS.ui.toast((err && err.message) || "Could not label this renter.", "err");
              }
            );
        });
        return;
      }
      var fulfill = e.target.closest("[data-fulfill]");
      if (fulfill && NS.api) {
        var reqId = fulfill.getAttribute("data-fulfill");
        var staffUser = NS.auth.current();
        NS.api
          .put("/data-requests/" + encodeURIComponent(reqId), {
            status: "fulfilled",
            handled_by: staffUser && staffUser.apiId
          })
          .then(function () {
            NS.ui.toast("Data request fulfilled.", "ok");
            render();
          }, function (err) {
            NS.ui.toast((err && err.data && err.data.message) || "Could not fulfill that request.", "err");
          });
        return;
      }
      var btn = e.target.closest("[data-id]");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      var status = btn.getAttribute("data-status");
      if (!id) return;
      var msg = status === "disabled" ? "Disable this customer account?" : "Enable this customer account?";
      NS.ui.askYesNo(msg, { title: "Save edit" }).then(function (ok) {
        if (!ok) return;
        try {
          NS.auth.setUserStatus(id, status, NS.security.getCsrf());
          render();
          NS.ui.toast("Account updated.", "ok");
        } catch (err) {
          NS.ui.toast(err.message, "err");
        }
      });
    });
    function loadDataRequests() {
      var panel = document.getElementById("data-request-panel");
      if (!panel || !NS.api) return;
      NS.api.get("/data-requests", { query: { status: "pending" } }).then(
        function (res) {
          var rows = (res && res.data) || res || [];
          if (!Array.isArray(rows)) rows = [];
          panel.innerHTML =
            "<h3>Pending data requests</h3>" +
            (rows.length
              ? '<table class="table"><thead><tr><th>Renter</th><th>Type</th><th></th></tr></thead><tbody>' +
                rows
                  .map(function (r) {
                    return (
                      "<tr><td>" +
                      NS.security.escapeHtml(String(r.user_id || "")) +
                      "</td><td>" +
                      NS.security.escapeHtml(r.type) +
                      '</td><td><button class="btn btn-gold" data-fulfill="' +
                      r.request_id +
                      '">Fulfill</button></td></tr>'
                    );
                  })
                  .join("") +
                "</tbody></table>"
              : "<p class='notice'>No pending view or delete requests.</p>");
        },
        function () {
          panel.innerHTML = "<p class='notice'>Could not load data requests.</p>";
        }
      );
    }
    var _render = render;
    render = function () {
      _render();
      loadDataRequests();
    };
    render();
  }

  function adminReports() {
    mountAdminNav();
    var r = NS.domain.report();
    var kpi = document.getElementById("kpi-row");
    if (kpi) {
      kpi.innerHTML =
        '<div class="stat"><span>' +
        r.bookings +
        "</span>bookings</div>" +
        '<div class="stat"><span>' +
        NS.ui.peso(r.revenue) +
        "</span>paid revenue</div>" +
        '<div class="stat"><span>' +
        (r.drivers || 0) +
        "</span>active drivers</div>" +
        '<div class="stat"><span>' +
        (r.openMaintenance || 0) +
        "</span>open maintenance</div>";
    }
    var bars = document.getElementById("revenue-bars");
    var max = 1;
    Object.keys(r.byType).forEach(function (k) {
      if (r.byType[k] > max) max = r.byType[k];
    });
    bars.innerHTML = Object.keys(r.byType)
      .map(function (k) {
        var pct = Math.round((r.byType[k] / max) * 100);
        return (
          '<div class="bar-row"><span>' +
          NS.security.escapeHtml(k) +
          "</span><div class='bar'><i style='width:" +
          pct +
          "%'></i></div><em>" +
          NS.ui.peso(r.byType[k]) +
          "</em></div>"
        );
      })
      .join("") || "<p class='notice'>No paid bookings yet.</p>";
    document.getElementById("status-pills").innerHTML = Object.keys(r.byStatus)
      .map(function (k) {
        return NS.ui.statusBadge(k) + " " + r.byStatus[k];
      })
      .join(" ") || "<span class='notice'>No bookings yet.</span>";
  }

  function adminActivityLog() {
    mountAdminNav();
    var host = document.getElementById("audit-list");
    var moreHost = document.getElementById("audit-more");
    var summary = document.getElementById("audit-summary");
    if (!host) return;
    var PAGE = 15;
    var list = NS.domain.auditLog() || [];
    var shown = 0;

    function itemHtml(a) {
      return (
        '<li class="audit-item"><div><strong>' +
        NS.security.escapeHtml(a.action) +
        "</strong><span>" +
        NS.security.escapeHtml(a.detail) +
        "</span></div><em>" +
        NS.ui.fmtDate(a.at) +
        "</em></li>"
      );
    }

    function updateChrome() {
      if (summary) {
        summary.textContent = list.length
          ? "Showing " + shown + " of " + list.length
          : "No activity recorded yet.";
      }
      if (!moreHost) return;
      var left = list.length - shown;
      moreHost.hidden = left <= 0;
      moreHost.innerHTML = left
        ? '<button type="button" class="btn btn-ghost audit-load-more" data-audit-more>Load more</button>'
        : "";
    }

    function appendPage() {
      if (!list.length) {
        host.innerHTML = "<li class='notice'>No activity recorded yet.</li>";
        shown = 0;
        updateChrome();
        return;
      }
      var next = list.slice(shown, shown + PAGE);
      if (!shown) host.innerHTML = "";
      host.insertAdjacentHTML("beforeend", next.map(itemHtml).join(""));
      shown += next.length;
      updateChrome();
    }

    if (moreHost) {
      moreHost.onclick = function (e) {
        if (!e.target.closest("[data-audit-more]")) return;
        appendPage();
      };
    }

    appendPage();
  }

  function vehicleOptionsHtml(selected) {
    return NS.domain
      .vehicles()
      .map(function (v) {
        return (
          '<option value="' +
          v.id +
          '"' +
          (v.id === selected ? " selected" : "") +
          ">" +
          NS.security.escapeHtml(v.name + " · " + v.plate) +
          "</option>"
        );
      })
      .join("");
  }

  function adminDrivers() {
    mountAdminNav();
    var isAdmin = NS.auth.hasRole("admin");
    var canManage = NS.auth.hasRole("staff");
    var formWrap = document.getElementById("driver-form-wrap");
    var listHost = document.getElementById("drivers-list");
    var pillsHost = document.getElementById("status-pills");

    function dutyOf(d) {
      return d.dutyStatus === "on_call" ? "on_call" : "regular";
    }

    function render() {
      var list = NS.domain.drivers();
      var regular = 0;
      var onCall = 0;
      list.forEach(function (d) {
        if (dutyOf(d) === "on_call") onCall++;
        else regular++;
      });
      if (pillsHost) {
        pillsHost.innerHTML =
          NS.ui.statusBadge("regular") +
          " " +
          regular +
          "  " +
          NS.ui.statusBadge("on_call") +
          " " +
          onCall;
      }

      listHost.innerHTML =
        list
          .map(function (d) {
            return (
              '<article class="booking-card"><div><p class="eyebrow">' +
              NS.security.escapeHtml(d.typeDriverLicense || "Driver") +
              "</p><h3>" +
              NS.security.escapeHtml(d.fullName) +
              "</h3><p>" +
              NS.security.escapeHtml(d.driverLicense) +
              " · expires " +
              NS.security.escapeHtml(d.licenseExpiry) +
              (d.phone ? "<br>" + NS.security.escapeHtml(d.phone) : "") +
              "</p></div><div class=\"driver-card-badges\">" +
              NS.ui.statusBadge(dutyOf(d)) +
              NS.ui.statusBadge(d.status) +
              (canManage
                ? '<div class="btn-row"><button class="btn btn-ghost" data-edit="' +
                  d.id +
                  '">Edit</button>' +
                  (isAdmin ? '<button class="btn btn-ghost" data-del="' + d.id + '">Remove</button>' : "") +
                  "</div>"
                : "") +
              "</div></article>"
            );
          })
          .join("") || "<p class='notice'>No drivers yet.</p>";
    }

    if (canManage) {
      formWrap.innerHTML =
        '<form id="driver-form" class="form-card">' +
        '<input type="hidden" name="id">' +
        '<input type="hidden" name="userId">' +
        '<input type="hidden" name="avatar" id="driver-avatar-data" value="">' +
        '<div class="row g-2">' +
        '<div class="col-md-4"><label class="field">Full name <input class="form-control" name="fullName" required autocomplete="name"></label></div>' +
        '<div class="col-md-4"><label class="field">Phone <input class="form-control" name="phone" inputmode="tel" autocomplete="tel" required placeholder="09XXXXXXXXX"></label></div>' +
        '<div class="col-md-4"><label class="field">Email <input class="form-control" name="email" type="email" autocomplete="email" required></label></div>' +
        '<div class="col-md-4"><label class="field">License no. <input class="form-control" name="driverLicense" required></label></div>' +
        '<div class="col-md-4"><label class="field">License type <input class="form-control" name="typeDriverLicense" value="Professional"></label></div>' +
        '<div class="col-md-4"><label class="field">Expiry <input class="form-control" name="licenseExpiry" type="date" required></label></div>' +
        '<div class="col-md-4"><label class="field">Roster <select class="form-select" name="status"><option value="active">active</option><option value="inactive">inactive</option></select></label></div>' +
        '<div class="col-md-4"><label class="field">Duty status <select class="form-select" name="dutyStatus"><option value="regular">Regular</option><option value="on_call">On call</option></select></label></div>' +
        '<div class="col-md-4" id="driver-password-wrap"><label class="field">Password <div class="input-with-action"><input class="form-control" name="password" type="text" autocomplete="new-password" spellcheck="false"><button class="btn btn-ghost" type="button" id="driver-generate-password">Generate</button></div></label></div>' +
        "</div>" +
        '<div class="license-photo-field driver-photo-field">' +
        '<p class="field-label">Driver\'s license photo <em>(optional)</em></p>' +
        '<div class="license-photo-row">' +
        '<div id="driver-photo-preview" class="license-photo-preview is-empty" aria-hidden="true">No ID yet</div>' +
        '<div class="license-photo-actions">' +
        '<input id="driver-photo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>' +
        '<button class="btn btn-ghost" type="button" id="driver-photo-pick">Upload license</button>' +
        '<button class="btn btn-ghost" type="button" id="driver-photo-clear" hidden>Remove</button>' +
        '<p class="fineprint" id="driver-photo-ocr-status">JPG, PNG, or WebP. We\'ll try to read the name, license no., and expiry.</p>' +
        "</div></div></div>" +
        '<p id="driver-form-status" class="notice" role="status" aria-live="polite">Upload a license photo or fill the fields, generate a password, then Save driver.</p>' +
        '<div class="btn-row driver-form-actions">' +
        '<button class="btn btn-ghost" type="button" id="driver-reset-btn">Clear</button>' +
        '<button class="btn btn-gold" type="submit" id="driver-save-btn">Save driver</button>' +
        "</div></form>";

      var form = document.getElementById("driver-form");
      var statusEl = document.getElementById("driver-form-status");
      var passwordWrap = document.getElementById("driver-password-wrap");
      var generateBtn = document.getElementById("driver-generate-password");
      var resetBtn = document.getElementById("driver-reset-btn");
      var photoInput = document.getElementById("driver-photo-input");
      var photoPick = document.getElementById("driver-photo-pick");
      var photoClear = document.getElementById("driver-photo-clear");
      var photoPreview = document.getElementById("driver-photo-preview");
      var photoOcrStatus = document.getElementById("driver-photo-ocr-status");
      var editingDriver = false;

      function setStatus(message, kind) {
        if (!statusEl) return;
        statusEl.className = "notice" + (kind ? " " + kind : "");
        statusEl.textContent = message;
      }

      function setOcrStatus(message) {
        if (photoOcrStatus) photoOcrStatus.textContent = message || "";
      }

      function formatOcrDriverName(raw) {
        var name = String(raw || "").trim().replace(/\s+/g, " ");
        if (!name) return "";
        if (name.indexOf(",") !== -1) {
          var bits = name.split(",");
          var last = String(bits[0] || "").trim();
          var rest = bits.slice(1).join(",").trim();
          return (rest + " " + last).replace(/\s+/g, " ").trim();
        }
        return name;
      }

      function applyOcrToDriverForm(data) {
        var filled = [];
        var fullName = formatOcrDriverName(data && data.fullName);
        if (fullName && !String(form.fullName.value || "").trim()) {
          form.fullName.value = fullName;
          filled.push("name");
        }
        if (data && data.idNumber && !String(form.driverLicense.value || "").trim()) {
          form.driverLicense.value = String(data.idNumber).toUpperCase().replace(/\s+/g, "");
          filled.push("license no.");
        }
        if (data && data.expiry && !String(form.licenseExpiry.value || "").trim()) {
          form.licenseExpiry.value = data.expiry;
          filled.push("expiry");
        }
        if (data && data.licenseClass && (!form.typeDriverLicense.value || form.typeDriverLicense.value === "Professional")) {
          /* Keep Professional as default; still surface DL codes in the notice. */
          filled.push("DL codes " + data.licenseClass);
        }
        return filled;
      }

      function setPhoto(dataUrl) {
        form.avatar.value = dataUrl || "";
        if (dataUrl) {
          photoPreview.classList.remove("is-empty");
          photoPreview.innerHTML = '<img src="' + dataUrl + '" alt="Driver license preview">';
          photoClear.hidden = false;
          if (photoPick) photoPick.textContent = "Replace license";
        } else {
          photoPreview.classList.add("is-empty");
          photoPreview.textContent = "No ID yet";
          photoClear.hidden = true;
          if (photoPick) photoPick.textContent = "Upload license";
          setOcrStatus("JPG, PNG, or WebP. We'll try to read the name, license no., and expiry.");
        }
      }

      function setCreateMode() {
        editingDriver = false;
        form.id.value = "";
        form.userId.value = "";
        if (passwordWrap) passwordWrap.hidden = false;
        form.password.required = true;
        form.email.readOnly = false;
        setStatus("Upload a license photo or fill the fields, generate a password, then Save driver.");
      }

      function resetForm() {
        form.reset();
        form.typeDriverLicense.value = "Professional";
        form.status.value = "active";
        form.dutyStatus.value = "regular";
        setPhoto("");
        NS.ui.bindCsrf(form);
        setCreateMode();
      }

      NS.ui.bindCsrf(form);
      setCreateMode();

      if (NS.ui.bindAccountPhone) {
        NS.ui.bindAccountPhone(form.phone, {
          button: document.getElementById("driver-save-btn"),
          ownPhone: function () {
            if (!editingDriver || !form.userId.value) return "";
            var u = NS.auth.userById(form.userId.value);
            return (u && u.phone) || "";
          },
          userId: ""
        });
      }
      if (NS.ui.bindAccountEmail) {
        NS.ui.bindAccountEmail(form.email, {
          button: document.getElementById("driver-save-btn"),
          ownEmail: function () {
            if (!editingDriver || !form.userId.value) return "";
            var u = NS.auth.userById(form.userId.value);
            return (u && u.email) || "";
          },
          userId: ""
        });
      }

      generateBtn.addEventListener("click", function () {
        form.password.value = NS.security.generateAccountPassword();
        setStatus("Password generated. Copy it after saving — it will not be shown again.", "ok");
      });

      photoPick.addEventListener("click", function () {
        photoInput.click();
      });
      photoClear.addEventListener("click", function () {
        photoInput.value = "";
        setPhoto("");
      });
      photoInput.addEventListener("change", function () {
        var file = photoInput.files && photoInput.files[0];
        photoInput.value = "";
        if (!file) return;

        var qualityNote = "";
        var check =
          NS.ocr && NS.ocr.assessQuality
            ? NS.ocr.assessQuality(file, { profile: "document" })
            : Promise.resolve({ ok: true, issues: [] });

        check
          .then(function (result) {
            if (result && !result.ok && result.issues && result.issues.length) {
              qualityNote = result.issues
                .map(function (issue) {
                  return issue.message;
                })
                .join(" ");
              setOcrStatus(qualityNote + " Trying to read it anyway…");
            } else {
              setOcrStatus("Reading the license…");
            }
            var readPhoto = NS.ui.readLicensePhoto || NS.ui.readImageAsAvatar;
            readPhoto(file, function (err, previewUrl) {
              if (err) {
                setOcrStatus(err.message || "Could not read that photo.");
                NS.ui.toast(err.message || "Could not read that photo.", "err");
                return;
              }
              setPhoto(previewUrl);
              /* Smaller copy for the account avatar; preview keeps the clearer license image. */
              if (NS.ui.readImageAsAvatar) {
                NS.ui.readImageAsAvatar(file, function (avatarErr, avatarUrl) {
                  if (!avatarErr && avatarUrl) form.avatar.value = avatarUrl;
                });
              }
              if (!NS.ocr || !NS.ocr.scan) {
                setOcrStatus("License attached. Automatic reading is unavailable — type the details.");
                return;
              }
              setOcrStatus("Reading the license… this can take a few seconds.");
              /* Scan the original file so small digits stay sharp. */
              NS.ocr
                .scan(file, function (p) {
                  setOcrStatus("Reading the license… " + Math.round(p * 100) + "%");
                })
                .then(function (data) {
                  var filled = applyOcrToDriverForm(data);
                  var msg =
                    (qualityNote ? qualityNote + " " : "") +
                    (filled.length
                      ? "Read " + filled.join(", ") + ". Review anything that looks off, then add email/phone/password."
                      : "License attached, but we couldn't read the details. Please type them in.");
                  setOcrStatus(msg);
                  setStatus(msg, filled.length ? "ok" : "");
                })
                .catch(function (e) {
                  var fail = (e && e.message) || "Could not read the license automatically. Please type the details.";
                  setOcrStatus(fail);
                  setStatus(fail, "err");
                });
            });
          })
          .catch(function () {
            setOcrStatus("Could not check that photo. Try a brighter, sharper picture, or type the details.");
          });
      });

      resetBtn.addEventListener("click", function () {
        resetForm();
      });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (form.phone.getAttribute("data-phone-blocked") === "1") {
          NS.ui.toast("This mobile number is already registered.", "err");
          return;
        }
        if (form.email.getAttribute("data-email-blocked") === "1") {
          NS.ui.toast("This email is already registered.", "err");
          return;
        }
        var isEdit = !!form.id.value;
        NS.ui.askYesNo(isEdit ? "Save changes to this driver?" : "Create this driver account?", {
          title: "Save driver"
        }).then(function (ok) {
          if (!ok) return;
          var csrf = form.csrf.value;
          if (isEdit) {
            Promise.resolve()
              .then(function () {
                return NS.domain.saveDriver(
                  {
                    id: form.id.value,
                    userId: form.userId.value || undefined,
                    fullName: form.fullName.value,
                    phone: form.phone.value,
                    driverLicense: form.driverLicense.value,
                    typeDriverLicense: form.typeDriverLicense.value,
                    licenseExpiry: form.licenseExpiry.value,
                    status: form.status.value,
                    dutyStatus: form.dutyStatus.value
                  },
                  csrf
                );
              })
              .then(function () {
                resetForm();
                render();
                NS.ui.toast("Driver updated.", "ok");
              })
              .catch(function (err) {
                NS.ui.bindCsrf(form);
                NS.ui.toast(err.message, "err");
              });
            return;
          }

          if (!form.password.value) {
            form.password.value = NS.security.generateAccountPassword();
          }
          Promise.resolve()
            .then(function () {
              return NS.domain.createDriverAccount(
                {
                  fullName: form.fullName.value,
                  email: form.email.value,
                  phone: form.phone.value,
                  password: form.password.value,
                  driverLicense: form.driverLicense.value,
                  typeDriverLicense: form.typeDriverLicense.value,
                  licenseExpiry: form.licenseExpiry.value,
                  status: form.status.value,
                  dutyStatus: form.dutyStatus.value,
                  avatar: form.avatar.value || ""
                },
                csrf
              );
            })
            .then(function (created) {
              var email = created.email;
              var password = created.password;
              resetForm();
              render();
              setStatus(
                "Driver account created. Email: " + email + " · Password: " + password + " — copy and give these to the driver now.",
                "ok"
              );
              NS.ui.toast("Driver account created. Copy the password from the notice below.", "ok");
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText("Email: " + email + "\nPassword: " + password).catch(function () {});
              }
            })
            .catch(function (err) {
              NS.ui.bindCsrf(form);
              setStatus(err.message || "Could not create the driver account.", "err");
              NS.ui.toast(err.message, "err");
            });
        });
      });

      listHost.addEventListener("click", function (e) {
        var edit = e.target.getAttribute("data-edit");
        var del = e.target.getAttribute("data-del");
        if (edit) {
          var d = NS.domain.getDriver(edit);
          if (!d) return;
          editingDriver = true;
          var linked = d.userId ? NS.auth.userById(d.userId) : null;
          form.id.value = d.id;
          form.userId.value = d.userId || "";
          form.fullName.value = d.fullName;
          form.phone.value = d.phone || "";
          form.email.value = (linked && linked.email) || "";
          form.email.readOnly = true;
          form.driverLicense.value = d.driverLicense;
          form.typeDriverLicense.value = d.typeDriverLicense;
          form.licenseExpiry.value = d.licenseExpiry;
          form.status.value = d.status;
          form.dutyStatus.value = dutyOf(d);
          form.password.value = "";
          form.password.required = false;
          if (passwordWrap) passwordWrap.hidden = true;
          setPhoto((linked && linked.avatar) || "");
          setStatus(
            linked
              ? "Editing driver account " + linked.email + ". Password stays unchanged."
              : "Editing driver roster details.",
            "ok"
          );
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        if (del) {
          NS.ui.askYesNo("Remove this driver?", { title: "Remove driver" }).then(function (ok) {
            if (!ok) return;
            try {
              NS.domain.removeDriver(del, NS.security.getCsrf());
              resetForm();
              render();
              NS.ui.toast("Driver removed.", "ok");
            } catch (err) {
              NS.ui.toast(err.message, "err");
            }
          });
        }
      });
    } else {
      formWrap.innerHTML = "<p class='notice'>View only.</p>";
    }
    render();
  }

  function adminFleetOps() {
    mountAdminNav();
    var canManage = NS.auth.hasRole("staff");
    var forms = document.getElementById("fleet-ops-forms");
    var regsHost = document.getElementById("regs-list");
    var maintHost = document.getElementById("maint-list");
    var fuelHost = document.getElementById("fuel-list");

    function renderLists() {
      if (NS.domain.remapVehicleIdsFromApi) NS.domain.remapVehicleIdsFromApi();
      if (NS.domain.backfillFleetVehicleNames) NS.domain.backfillFleetVehicleNames();
      var regs = NS.domain.vehicleRegs();
      regsHost.innerHTML = regs.length
        ? '<div class="ops-table-wrap"><table class="ops-table">' +
          "<thead><tr><th>Vehicle</th><th>Plate</th><th class=\"num\">Renewal date</th><th class=\"num\">Next renewal</th></tr></thead><tbody>" +
          regs
            .map(function (r) {
              var renewDay = r.renewalScheduledDay
                ? /^\d{4}-\d{2}-\d{2}$/.test(String(r.renewalScheduledDay))
                  ? String(r.renewalScheduledDay).slice(-2)
                  : String(r.renewalScheduledDay)
                : "";
              return (
                "<tr><td><strong class=\"ops-vehicle\">" +
                NS.security.escapeHtml(NS.domain.vehicleDisplayName(r.vehicleId, r)) +
                "</strong></td><td><span class=\"ops-meta\">" +
                NS.security.escapeHtml(r.plateNumber || "—") +
                "</span></td><td class=\"num\">" +
                NS.security.escapeHtml(renewDay ? "Day " + renewDay + " of month" : r.renewalScheduledDay || "—") +
                "</td><td class=\"num\">" +
                NS.security.escapeHtml(r.nextRegRenewal || "—") +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>"
        : "<p class='notice'>No registration records.</p>";

      var jobs = NS.domain.maintenances();
      maintHost.innerHTML = jobs.length
        ? '<div class="ops-maint-list">' +
          jobs
            .map(function (m) {
              return (
                '<article class="ops-maint-row">' +
                '<div class="ops-maint-main">' +
                '<strong class="ops-vehicle">' +
                NS.security.escapeHtml(NS.domain.vehicleDisplayName(m.vehicleId, m)) +
                "</strong>" +
                '<span class="ops-meta">' +
                NS.security.escapeHtml(m.maintenanceType) +
                (m.notes ? " · " + NS.security.escapeHtml(m.notes) : "") +
                "</span></div>" +
                '<div class="ops-maint-date num">' +
                NS.security.escapeHtml(m.scheduledDate) +
                "</div>" +
                '<div class="ops-maint-status">' +
                NS.ui.statusBadge(m.finished ? "completed" : "pending") +
                (canManage && !m.finished
                  ? '<button class="btn btn-pay" type="button" data-finish="' +
                    m.id +
                    '">Mark finished</button>'
                  : "") +
                "</div></article>"
              );
            })
            .join("") +
          "</div>"
        : "<p class='notice'>No maintenance jobs.</p>";

      var fuels = NS.domain.fuelRecords().slice(0, 20);
      fuelHost.innerHTML = fuels.length
        ? '<div class="ops-table-wrap"><table class="ops-table">' +
          "<thead><tr><th>Vehicle</th><th>Fuel type</th><th class=\"num\">Recorded</th></tr></thead><tbody>" +
          fuels
            .map(function (f) {
              return (
                "<tr><td><strong class=\"ops-vehicle\">" +
                NS.security.escapeHtml(NS.domain.vehicleDisplayName(f.vehicleId, f)) +
                "</strong></td><td><span class=\"ops-meta\">" +
                NS.security.escapeHtml(f.fuelType || "—") +
                "</span></td><td class=\"num\">" +
                NS.security.escapeHtml(NS.ui.fmtDate(f.recordedAt)) +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>"
        : "<p class='notice'>No fuel records.</p>";
    }

    if (canManage) {
      forms.innerHTML =
        '<div class="form-card fleet-ops-vehicle">' +
        "<h3>Select vehicle</h3>" +
        '<p class="fineprint">This vehicle applies to registration, maintenance, and fuel below.</p>' +
        '<label class="field">Vehicle <select class="form-select" id="fleet-ops-vehicle" required>' +
        vehicleOptionsHtml() +
        "</select></label></div>" +
        '<div class="fleet-ops-grid">' +
        '<div class="form-card fleet-ops-card">' +
        "<h3>Save registration</h3>" +
        '<form id="reg-form" class="fleet-ops-form">' +
        '<input type="hidden" name="vehicleId">' +
        '<div class="fleet-ops-fields">' +
        '<label class="field">Renewal date <input class="form-control" name="renewalScheduledDay" type="date" required></label>' +
        '<label class="field">Next renewal <span class="field-hint">auto-filled +1 year · editable</span>' +
        '<input class="form-control" name="nextRegRenewal" type="date" required></label>' +
        "</div>" +
        '<div class="fleet-ops-actions">' +
        saveActionButtonHtml("Save") +
        "</div>" +
        "</form></div>" +
        '<div class="form-card fleet-ops-card">' +
        "<h3>Schedule maintenance</h3>" +
        '<form id="mnt-form" class="fleet-ops-form">' +
        '<input type="hidden" name="vehicleId">' +
        '<div class="fleet-ops-fields">' +
        '<label class="field">Type <select class="form-select" name="maintenanceType" required>' +
        "<option value=\"\">Choose type</option>" +
        "<option>Oil change</option>" +
        "<option>Tire rotation</option>" +
        "<option>Brake service</option>" +
        "<option>Battery check</option>" +
        "<option>Tune-up</option>" +
        "<option>Body / exterior</option>" +
        "<option>Other</option>" +
        "</select></label>" +
        '<label class="field">Scheduled <input class="form-control" name="scheduledDate" type="date" required></label>' +
        "</div>" +
        '<div class="fleet-ops-actions">' +
        saveActionButtonHtml("Save") +
        "</div>" +
        "</form></div>" +
        '<div class="form-card fleet-ops-card">' +
        "<h3>Log fuel type</h3>" +
        '<form id="fuel-form" class="fleet-ops-form">' +
        '<input type="hidden" name="vehicleId">' +
        '<div class="fleet-ops-fields">' +
        '<label class="field">Fuel type <select class="form-select" name="fuelType" required>' +
        "<option>Gasoline</option><option>Diesel</option></select></label>" +
        "</div>" +
        '<div class="fleet-ops-actions">' +
        saveActionButtonHtml("Save") +
        "</div>" +
        "</form></div>" +
        "</div>";

      ["reg-form", "mnt-form", "fuel-form"].forEach(function (id) {
        var f = document.getElementById(id);
        if (f) NS.ui.bindCsrf(f);
      });

      var vehiclePick = document.getElementById("fleet-ops-vehicle");
      function syncVehicleContext() {
        var vid = vehiclePick ? vehiclePick.value : "";
        ["reg-form", "mnt-form", "fuel-form"].forEach(function (id) {
          var form = document.getElementById(id);
          if (form && form.vehicleId) form.vehicleId.value = vid;
        });
      }
      if (vehiclePick) {
        vehiclePick.addEventListener("change", syncVehicleContext);
        syncVehicleContext();
      }

      var regForm = document.getElementById("reg-form");
      function addOneYear(iso) {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
        var d = new Date(iso + "T00:00:00");
        d.setFullYear(d.getFullYear() + 1);
        return (
          d.getFullYear() +
          "-" +
          ("0" + (d.getMonth() + 1)).slice(-2) +
          "-" +
          ("0" + d.getDate()).slice(-2)
        );
      }
      if (regForm && regForm.renewalScheduledDay) {
        regForm.renewalScheduledDay.addEventListener("change", function () {
          var next = addOneYear(regForm.renewalScheduledDay.value);
          if (next && regForm.nextRegRenewal) regForm.nextRegRenewal.value = next;
        });
      }

      document.getElementById("reg-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var form = e.target;
        syncVehicleContext();
        if (!form.vehicleId.value) {
          NS.ui.toast("Select a vehicle first.", "err");
          return;
        }
        try {
          NS.domain.saveVehicleReg(
            {
              vehicleId: form.vehicleId.value,
              renewalScheduledDay: form.renewalScheduledDay.value,
              nextRegRenewal: form.nextRegRenewal.value
            },
            form.csrf.value
          );
          NS.ui.bindCsrf(form);
          renderLists();
          NS.ui.toast("Registration saved.", "ok");
        } catch (err) {
          NS.ui.bindCsrf(form);
          NS.ui.toast(err.message, "err");
        }
      });

      document.getElementById("mnt-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var form = e.target;
        syncVehicleContext();
        if (!form.vehicleId.value) {
          NS.ui.toast("Select a vehicle first.", "err");
          return;
        }
        try {
          NS.domain.saveMaintenance(
            {
              vehicleId: form.vehicleId.value,
              maintenanceType: form.maintenanceType.value,
              scheduledDate: form.scheduledDate.value,
              finished: false
            },
            form.csrf.value
          );
          form.reset();
          NS.ui.bindCsrf(form);
          syncVehicleContext();
          renderLists();
          NS.ui.toast("Maintenance scheduled.", "ok");
        } catch (err) {
          NS.ui.bindCsrf(form);
          NS.ui.toast(err.message, "err");
        }
      });

      document.getElementById("fuel-form").addEventListener("submit", function (e) {
        e.preventDefault();
        var form = e.target;
        syncVehicleContext();
        if (!form.vehicleId.value) {
          NS.ui.toast("Select a vehicle first.", "err");
          return;
        }
        try {
          NS.domain.saveFuelRecord(
            { vehicleId: form.vehicleId.value, fuelType: form.fuelType.value },
            form.csrf.value
          );
          NS.ui.bindCsrf(form);
          renderLists();
          NS.ui.toast("Fuel record saved.", "ok");
        } catch (err) {
          NS.ui.bindCsrf(form);
          NS.ui.toast(err.message, "err");
        }
      });

      maintHost.addEventListener("click", function (e) {
        var id = e.target.getAttribute("data-finish");
        if (!id) return;
        var job = NS.domain.maintenances().filter(function (m) {
          return m.id === id;
        })[0];
        if (!job) return;
        try {
          NS.domain.saveMaintenance(
            {
              id: job.id,
              vehicleId: job.vehicleId,
              maintenanceType: job.maintenanceType,
              scheduledDate: job.scheduledDate,
              performedAt: new Date().toISOString().slice(0, 10),
              finished: true,
              notes: job.notes
            },
            NS.security.getCsrf()
          );
          renderLists();
          NS.ui.toast("Maintenance marked finished.", "ok");
        } catch (err) {
          NS.ui.toast(err.message, "err");
        }
      });
    } else {
      forms.innerHTML = "<p class='notice'>View only.</p>";
    }
    renderLists();
  }

  function adminPayments() {
    mountAdminNav();
    var esc = NS.security.escapeHtml;
    var host = document.getElementById("payments-list");
    var form = document.getElementById("payment-form");
    var feeNote = document.getElementById("payment-fee");

    function payable() {
      return NS.domain.allBookings().filter(function (b) {
        return b.status !== "cancelled" && b.status !== "rejected";
      });
    }

    function paidSoFar(bookingId) {
      return NS.domain.payments().reduce(function (sum, p) {
        return p.bookingId === bookingId && p.paymentStatus === "paid" ? sum + (Number(p.amount) || 0) : sum;
      }, 0);
    }

    function fillBookings(selected) {
      var list = payable();
      form.bookingId.innerHTML = list.length
        ? list
            .map(function (b) {
              var u = NS.auth.userById(b.userId);
              return (
                '<option value="' + esc(b.id) + '"' + (b.id === selected ? " selected" : "") + ">" +
                esc((b.ref || b.id) + " · " + (u ? u.firstName + " " + u.lastName : "Customer") + " · " +
                  NS.ui.peso(b.total).replace(/<[^>]+>/g, "") + " · " + b.paymentStatus) +
                "</option>"
              );
            })
            .join("")
        : '<option value="">No open bookings</option>';
    }

    function titleCase(value) {
      return String(value || "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, function (ch) {
          return ch.toUpperCase();
        });
    }

    function fillBrands() {
      var isCash = form.method.value === "cash";
      var brands = NS.domain.PAYMENT_BRANDS[form.method.value] || [];
      form.brand.innerHTML = brands
        .map(function (b) {
          return "<option>" + esc(b) + "</option>";
        })
        .join("");
      form.querySelectorAll("[data-cashless-only]").forEach(function (el) {
        el.hidden = isCash;
      });
      form.brand.disabled = isCash;
      form.brand.required = !isCash;
      form.last4.disabled = isCash;
      if (isCash) {
        form.last4.value = "";
        if (form.brand.options.length) form.brand.selectedIndex = 0;
      }
    }

    /* Prefill the amount with the balance still owed on the selected booking. */
    function fillAmount() {
      var b = NS.domain.getBooking(form.bookingId.value);
      if (!b) {
        feeNote.textContent = "";
        return;
      }
      var paid = paidSoFar(b.id);
      var balance = Math.max(0, (Number(b.total) || 0) - paid);
      form.amount.value = (balance || Number(b.total) || 0).toFixed(2);
      var u = NS.auth.userById(b.userId);
      if (u && !form.holder.value) form.holder.value = u.firstName + " " + u.lastName;
      feeNote.innerHTML =
        "<span>Rental fee " +
        NS.ui.peso(b.subtotal) +
        " (" +
        (b.days || 1) +
        " day" +
        (b.days === 1 ? "" : "s") +
        ")" +
        (Number(b.extras) ? " + driver " + NS.ui.peso(b.extras) : "") +
        "</span> = <strong>" +
        NS.ui.peso(b.total) +
        "</strong>" +
        "<span class=\"pay-fee-split\">Recorded paid " +
        NS.ui.peso(paid) +
        " · Balance <strong>" +
        NS.ui.peso(balance) +
        "</strong></span>";
    }

    function render() {
      var list = NS.domain.allPayments();
      host.innerHTML = list.length
        ? '<div class="ops-table-wrap"><table class="ops-table pay-table"><thead><tr>' +
          "<th>Ref</th><th>Booking</th><th class=\"num\">Amount</th><th>Method</th><th>Payer</th><th class=\"num\">Date</th><th>Status</th><th class=\"pay-action-head\">Action</th>" +
          "</tr></thead><tbody>" +
          list
            .map(function (p) {
              var status = p.paymentStatus || "paid";
              var methodBits = [titleCase(p.paymentMethod || "")];
              if (p.brand && p.brand !== "Cash") methodBits.push(p.brand);
              if (p.last4 && /^\d{4}$/.test(p.last4)) methodBits.push("··" + p.last4);
              var hasReceipt = !!NS.domain.cashlessReceipt({
                id: p.bookingId,
                payment: { method: p.paymentMethod, brand: p.brand, receipt: p.receipt }
              });
              var action = hasReceipt
                ? '<button class="btn btn-ghost pay-action-btn" type="button" data-pay-receipt="' +
                  esc(p.bookingId) +
                  '">View <span class="pay-action-chevron" aria-hidden="true">›</span></button>'
                : '<span class="pay-action-muted">—</span>';
              return (
                "<tr><td title=\"" +
                esc(p.referenceNumber || p.id) +
                '">' +
                esc(p.referenceNumber || p.id) +
                '</td><td title="' +
                esc(p.bookingRef || p.bookingId) +
                '">' +
                esc(p.bookingRef || p.bookingId) +
                '</td><td class="num">' +
                NS.ui.peso(p.amount) +
                '</td><td title="' +
                esc(methodBits.filter(Boolean).join(" · ")) +
                '">' +
                esc(methodBits.filter(Boolean).join(" · ")) +
                '</td><td title="' +
                esc(p.holder || "") +
                '">' +
                esc(p.holder || "") +
                '</td><td class="num">' +
                NS.ui.fmtDate(p.paymentDate) +
                '</td><td class="pay-status-cell">' +
                NS.ui.statusBadge(status) +
                '</td><td class="pay-action-cell">' +
                action +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>"
        : "<p class='notice'>No payment records yet.</p>";
    }

    if (form) {
      NS.ui.bindCsrf(form);
      fillBookings(NS.ui.qs("booking"));
      fillBrands();
      form.paymentDate.value = new Date().toISOString().slice(0, 10);
      fillAmount();
      form.method.addEventListener("change", fillBrands);
      form.bookingId.addEventListener("change", function () {
        form.holder.value = "";
        fillAmount();
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        NS.ui.askYesNo("Save this payment record?", { title: "Record payment" }).then(function (ok) {
          if (!ok) return;
          try {
            var row = NS.domain.recordPayment(
              {
                bookingId: form.bookingId.value,
                amount: form.amount.value,
                paymentDate: form.paymentDate.value,
                method: form.method.value,
                brand: form.brand.value,
                last4: form.last4.value,
                status: form.status.value,
                holder: form.holder.value,
                referenceNumber: form.referenceNumber.value
              },
              form.csrf.value
            );
            var keep = form.bookingId.value;
            form.referenceNumber.value = "";
            form.last4.value = "";
            NS.ui.bindCsrf(form);
            fillBookings(keep);
            fillAmount();
            render();
            NS.ui.toast("Saved payment.", "ok");
          } catch (err) {
            NS.ui.bindCsrf(form);
            NS.ui.toast(err.message, "err");
          }
        });
      });
    }

    host.addEventListener("click", function (e) {
      var bookingId = e.target.getAttribute("data-pay-receipt");
      if (!bookingId) return;
      var paid = NS.domain.getBooking(bookingId);
      var shot = paid && NS.domain.cashlessReceipt(paid);
      if (!shot) {
        NS.ui.toast("No cashless receipt is on file for this payment.", "err");
        return;
      }
      openPaymentReceipt(shot, paid.ref);
    });

    host.addEventListener("change", function (e) {
      var id = e.target.getAttribute("data-pay-status");
      if (!id) return;
      try {
        NS.domain.setPaymentStatus(id, e.target.value, NS.security.getCsrf());
        if (form) {
          fillBookings(form.bookingId.value);
          fillAmount();
        }
        NS.ui.toast("Payment status updated.", "ok");
      } catch (err) {
        NS.ui.toast(err.message, "err");
        render();
      }
    });

    render();
    NS.pages.onSynced = function () {
      mountAdminNav();
      render();
      if (form) {
        fillBookings(form.bookingId.value);
        fillAmount();
      }
    };
  }

  function adminInbox() {
    mountAdminNav();
    var incomingHost = document.getElementById("incoming-bookings");
    var returnsHost = document.getElementById("pending-returns");
    if (document.body.getAttribute("data-inbox-bound") === "1") {
      if (NS.pages._inboxRefresh) NS.pages._inboxRefresh();
      return;
    }
    document.body.setAttribute("data-inbox-bound", "1");

    function bookingBucket(status) {
      if (status === "pending") return "pending";
      if (status === "completed" || status === "cancelled" || status === "rejected") return "completed";
      return "active";
    }

    function renderIncoming() {
      var incomingUi = captureBookingCardsState(incomingHost);
      var filterEl = document.getElementById("incoming-filter");
      var summary = document.getElementById("incoming-summary");
      var filter = filterEl ? filterEl.value : "all";
      var incoming = NS.domain.incomingBookings().slice();
      var counts = { pending: 0, active: 0, completed: 0 };
      incoming.forEach(function (b) { counts[bookingBucket(b.status)] += 1; });
      if (summary) {
        summary.textContent = incoming.length + " total · " + counts.pending + " pending · " + counts.active + " active · " + counts.completed + " done · first in, first out";
      }
      if (filter !== "all") {
        incoming = incoming.filter(function (b) { return bookingBucket(b.status) === filter; });
      }
      incomingHost.innerHTML = incoming.length
        ? incoming
            .map(function (b) {
              return (
                '<article class="booking-card booking-card-stacked is-collapsed" data-booking-card="' +
                NS.security.escapeHtml(b.id) +
                '"><div><p class="eyebrow">Incoming · Booking ' +
                NS.security.escapeHtml(b.ref) +
                "</p><h3>" +
                NS.security.escapeHtml(deskVehicleName(b)) +
                "</h3>" +
                '<p class="fineprint booking-sent-line">Sent ' +
                NS.security.escapeHtml(
                  NS.ui.fmtDateTime
                    ? NS.ui.fmtDateTime(b.createdAt || b.dateReserve || b.updatedAt)
                    : b.createdAt || "—"
                ) +
                "</p>" +
                '<div class="booking-card-extra">' +
                bookingDetailList(b) +
                "</div></div><div class=\"card-badges\">" +
                checkFirstBadge(b) +
                NS.ui.statusBadge(b.status) +
                NS.ui.statusBadge(b.paymentStatus) +
                '</div><div class="booking-card-side">' +
                '<button class="btn btn-pay" type="button" data-open-desk="' +
                b.id +
                '">Open desk</button>' +
                '<button class="btn btn-ghost booking-card-toggle" type="button" data-toggle-booking aria-expanded="false">Show more</button>' +
                "</div></article>"
              );
            })
            .join("")
        : "<p class='notice'>No incoming bookings waiting. New customer bookings show here as soon as they are made.</p>";
      restoreBookingCardsState(incomingHost, incomingUi);
    }

    function renderReturns() {
      if (!returnsHost) return;
      var returnsUi = captureBookingCardsState(returnsHost);
      var summary = document.getElementById("returns-summary");
      var returns = NS.domain.pendingReturns().slice().sort(function (a, b) {
        return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
      });
      if (summary) summary.textContent = returns.length + " waiting · newest first";
      returnsHost.classList.toggle("is-empty", !returns.length);
      returnsHost.innerHTML = returns.length
        ? returns
            .map(function (b) {
              return (
                '<article class="booking-card booking-card-stacked is-collapsed" data-booking-card="' +
                NS.security.escapeHtml(b.id) +
                '"><div><p class="eyebrow">Return vehicle · Booking ' +
                NS.security.escapeHtml(b.ref) +
                "</p><h3>" +
                NS.security.escapeHtml(deskVehicleName(b)) +
                "</h3>" +
                '<p class="fineprint booking-sent-line">Sent ' +
                NS.security.escapeHtml(
                  NS.ui.fmtDateTime
                    ? NS.ui.fmtDateTime(b.createdAt || b.dateReserve || b.updatedAt)
                    : b.createdAt || "—"
                ) +
                "</p>" +
                '<div class="booking-card-extra">' +
                bookingDetailList(b) +
                "</div></div><div class=\"card-badges\">" +
                NS.ui.statusBadge(b.status) +
                "</div>" +
                '<div class="booking-card-extra">' +
                driverAssignBarHtml(b) +
                bookingFlowNote(b) +
                "</div>" +
                '<div class="booking-card-side">' +
                '<button class="btn btn-gold" data-accept-return="' +
                b.id +
                '">Approve return</button>' +
                '<button class="btn btn-ghost booking-card-toggle" type="button" data-toggle-booking aria-expanded="false">Show more</button>' +
                "</div></article>"
              );
            })
            .join("")
        : '<div class="empty-state empty-state-compact" role="status">' +
            '<span class="empty-state-mark" aria-hidden="true"></span>' +
            "<p><strong>No returns waiting</strong></p>" +
            "<p class=\"fineprint\">When a renter requests a return, it shows up here.</p>" +
            "</div>";
      restoreBookingCardsState(returnsHost, returnsUi);
    }

    function acceptReturn(id) {
      NS.ui
        .askYesNo("Approve this return? The trip will be marked complete, and the car and driver become free.", {
          title: "Approve return",
          yes: "Approve",
          no: "Cancel"
        })
        .then(function (ok) {
          if (!ok) return;
          try {
            NS.domain.acceptVehicleReturn(id, NS.security.getCsrf());
            NS.ui.toast("Return approved. The trip is complete.", "ok");
            renderReturns();
            mountAdminNav();
          } catch (err) {
            NS.ui.toast(err.message, "err");
          }
        });
    }

    function toggleBookingCard(e, host) {
      var toggle = e.target.closest("[data-toggle-booking]");
      if (!toggle || !host.contains(toggle)) return false;
      var card = toggle.closest("[data-booking-card]");
      if (!card) return false;
      var open = card.classList.toggle("is-collapsed") === false;
      card.classList.toggle("is-expanded", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.textContent = open ? "Show less" : "Show more";
      return true;
    }

    if (returnsHost) {
      returnsHost.addEventListener("click", function (e) {
        if (toggleBookingCard(e, returnsHost)) return;
        var acceptBtn = e.target.closest("[data-accept-return]");
        var acceptId = acceptBtn ? acceptBtn.getAttribute("data-accept-return") : null;
        if (acceptId) {
          acceptReturn(acceptId);
          return;
        }
        inboxCardNavigate(e, returnsHost);
      });
    }

    if (incomingHost) {
      incomingHost.addEventListener("click", function (e) {
        if (toggleBookingCard(e, incomingHost)) return;
        var deskBtn = e.target.closest("[data-open-desk]");
        var deskId = deskBtn ? deskBtn.getAttribute("data-open-desk") : null;
        if (deskId) {
          openBookingDeskModal(deskId, function () {
            refreshInbox();
          });
          return;
        }
        inboxCardNavigate(e, incomingHost);
      });
    }

    var incomingFilter = document.getElementById("incoming-filter");
    if (incomingFilter) incomingFilter.addEventListener("change", renderIncoming);

    function refreshInbox() {
      mountAdminNav();
      renderIncoming();
      renderReturns();
    }

    renderIncoming();
    renderReturns();
    NS.pages._inboxRefresh = refreshInbox;
    NS.pages.onSynced = refreshInbox;
  }

  NS.admin = NS.admin || {};
  NS.admin.mountNav = mountAdminNav;
  NS.pages.adminHome = adminHome;
  NS.pages.adminVehicles = adminVehicles;
  NS.pages.adminBookings = adminBookings;
  NS.pages.adminCustomers = adminCustomers;
  NS.pages.adminReports = adminReports;
  NS.pages.adminActivityLog = adminActivityLog;
  NS.pages.adminDrivers = adminDrivers;
  NS.pages.adminFleetOps = adminFleetOps;
  NS.pages.adminPayments = adminPayments;
  NS.pages.adminInbox = adminInbox;
})(window);
