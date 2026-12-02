/**
 * Vehicles, bookings, payments, seed data. All in-browser.
 */
(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});

  var OFFICE_PICKUP = "Montalvan Burgos, Cagayan de Oro";

  var LOCATIONS = [
    OFFICE_PICKUP,
    "Laguindingan Airport (CGY)",
    "Divisoria / Downtown CDO",
    "SM City CDO Downtown Premier",
    "Centrio Mall",
    "Limketkai Center",
    "Uptown Cagayan de Oro",
    "Pueblo de Oro",
    "Cogon Public Market"
  ];

  var ADDONS = [
    { id: "driver", name: "Professional driver", daily: 1500 }
  ];

  var ACTIVE_BOOKING = { pending: 1, confirmed: 1, ongoing: 1, return_requested: 1 };

  function vehicles() {
    return NS.store.get("vehicles", []);
  }

  function saveVehicles(list) {
    NS.store.set("vehicles", list);
  }

  function bookings() {
    return NS.store.get("bookings", []);
  }

  function saveBookings(list) {
    NS.store.set("bookings", list);
  }

  /* First in, first out: lowest queue number (then earliest created time) is checked first. */
  function fifoCompare(a, b) {
    var aq = Number(a.queueNo) || 0;
    var bq = Number(b.queueNo) || 0;
    if (aq && bq && aq !== bq) return aq - bq;
    var at = String(a.createdAt || a.dateReserve || "");
    var bt = String(b.createdAt || b.dateReserve || "");
    if (at !== bt) return at < bt ? -1 : 1;
    return String(a.id || "").localeCompare(String(b.id || ""));
  }

  function fifoOrder(list) {
    return (list || bookings()).slice().sort(fifoCompare);
  }

  /* First in, last out: newest booking is checked first (highest queue number / latest created time). */
  function filoCompare(a, b) {
    return fifoCompare(b, a);
  }

  function filoOrder(list) {
    return (list || bookings()).slice().sort(filoCompare);
  }

  function nextQueueNo(list) {
    var max = 0;
    (list || bookings()).forEach(function (b) {
      var n = Number(b.queueNo) || 0;
      if (n > max) max = n;
    });
    return max + 1;
  }

  function ensureQueueNumbers(list) {
    var missing = false;
    for (var i = 0; i < list.length; i++) {
      if (!Number(list[i].queueNo)) missing = true;
    }
    if (!missing) return list;
    var n = 0;
    list.forEach(function (b) {
      var q = Number(b.queueNo) || 0;
      if (q > n) n = q;
    });
    fifoOrder(list).forEach(function (b) {
      if (!Number(b.queueNo)) {
        n += 1;
        b.queueNo = n;
      }
    });
    return list;
  }

  function queuePosition(booking) {
    if (!booking) return 0;
    if (Number(booking.queueNo)) return Number(booking.queueNo);
    var ordered = fifoOrder();
    for (var i = 0; i < ordered.length; i++) {
      if (ordered[i].id === booking.id) return i + 1;
    }
    return 0;
  }

  /* Earliest pending booking (FIFO). That is the one the desk should check first. */
  function firstBookingToCheck() {
    var ordered = fifoOrder();
    for (var i = 0; i < ordered.length; i++) {
      if (ordered[i].status === "pending") return ordered[i];
    }
    return null;
  }

  function bookingQueueText(booking) {
    if (!booking) return "";
    var total = bookings().length;
    var n = queuePosition(booking);
    var line = "Queue " + n + " of " + total;
    var first = firstBookingToCheck();
    if (first && first.id === booking.id) return line + " · Check this booking first";
    if (booking.status === "pending" && first) return line + " · Check after queue " + queuePosition(first);
    return line;
  }

  function drivers() {
    return NS.store.get("drivers", []);
  }

  function saveDrivers(list) {
    NS.store.set("drivers", list);
  }

  function vehicleRegs() {
    return NS.store.get("vehicleRegs", []);
  }

  function saveVehicleRegs(list) {
    NS.store.set("vehicleRegs", list);
  }

  function maintenances() {
    return NS.store.get("maintenances", []);
  }

  function saveMaintenances(list) {
    NS.store.set("maintenances", list);
  }

  function fuelRecords() {
    return NS.store.get("fuelRecords", []);
  }

  function saveFuelRecords(list) {
    NS.store.set("fuelRecords", list);
  }

  function vehicleTelemetry() {
    return NS.store.get("vehicleTelemetry", {});
  }

  function maintenancePredictions() {
    return NS.store.get("maintenancePredictions", {});
  }

  function isCashless(method, brand) {
    return method === "cashless" || /gcash|instapay|maya|grabpay/i.test(String(brand || ""));
  }

  function cashlessReceipt(booking) {
    if (!booking) return "";
    var pay = booking.payment || {};
    var method = pay.method || booking.paymentMethod || "";
    var brand = pay.brand || "";
    var receipt = pay.receipt || "";
    if (!/^data:image\//i.test(receipt)) {
      var row = payments().filter(function (p) {
        return p.bookingId === booking.id && /^data:image\//i.test(p.receipt || "");
      })[0];
      if (row) {
        receipt = row.receipt;
        method = method || row.paymentMethod || "";
        brand = brand || row.brand || "";
      }
    }
    return isCashless(method, brand) && /^data:image\//i.test(receipt) ? receipt : "";
  }

  function payments() {
    return NS.store.get("payments", []);
  }

  function savePayments(list) {
    NS.store.set("payments", list);
  }

  function getDriver(id) {
    if (id == null || id === "") return null;
    var list = drivers();
    var key = String(id);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id || String(list[i].id) === key) return list[i];
      if (list[i].apiId != null && String(list[i].apiId) === key) return list[i];
    }
    return null;
  }

  function ratings() {
    return NS.store.get("ratings", []);
  }

  function saveRatings(list) {
    NS.store.set("ratings", list);
  }

  function auditLog() {
    return NS.store.get("audit", []);
  }

  function audit(action, userId, detail) {
    var list = auditLog();
    list.unshift({
      id: "aud_" + NS.security.randomHex(6),
      action: NS.security.sanitizeText(action, 40),
      userId: userId || null,
      detail: NS.security.sanitizeText(detail, 180),
      at: new Date().toISOString()
    });
    NS.store.set("audit", list.slice(0, 200));
  }

  function getVehicle(id) {
    if (id == null || id === "") return null;
    var list = vehicles();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    var apiFromPrefix = /^veh_api_(\d+)$/.exec(String(id));
    if (apiFromPrefix) {
      var apiNum = Number(apiFromPrefix[1]);
      for (var j = 0; j < list.length; j++) {
        if (list[j].apiId === apiNum) return list[j];
      }
    }
    for (var k = 0; k < list.length; k++) {
      if (list[k].apiId != null && String(list[k].apiId) === String(id)) return list[k];
    }
    return null;
  }

  function looksLikeInternalVehicleId(id) {
    return /^veh_(api_)?\d+$/i.test(String(id || ""));
  }

  function nameFromVehicleRelation(rel) {
    if (!rel || typeof rel !== "object") return "";
    if (rel.name) return String(rel.name).trim();
    return [rel.brand, rel.model, rel.year_model].filter(Boolean).join(" ").trim();
  }

  /* UI only — never show veh_api_* or other internal ids. */
  function vehicleDisplayName(vehicleId, record) {
    record = record || {};
    var v = getVehicle(vehicleId);
    if (v && v.name) return v.name;
    if (record.vehicleName && !looksLikeInternalVehicleId(record.vehicleName)) return record.vehicleName;
    if (record.plateNumber) return record.plateNumber;
    if (v && v.plate) return v.plate;
    return "—";
  }

  function backfillFleetVehicleNames() {
    function patch(getter, saver) {
      var list = getter();
      var touched = false;
      list.forEach(function (row) {
        if (!row.vehicleId) return;
        var label = vehicleDisplayName(row.vehicleId, row);
        if (label !== "—" && row.vehicleName !== label) {
          row.vehicleName = label;
          touched = true;
        }
      });
      if (touched) saver(list);
    }
    patch(vehicleRegs, saveVehicleRegs);
    patch(maintenances, saveMaintenances);
    patch(fuelRecords, saveFuelRecords);
  }

  /* Fleet ops rows may still point at veh_api_N after vehicles adopt a seeded local id. */
  function remapVehicleIdsFromApi() {
    var byApi = {};
    vehicles().forEach(function (v) {
      if (v.apiId != null) byApi[v.apiId] = v.id;
    });
    if (!Object.keys(byApi).length) return;
    function fixId(vid) {
      var m = /^veh_api_(\d+)$/.exec(vid || "");
      if (m && byApi[Number(m[1])]) return byApi[Number(m[1])];
      return vid;
    }
    function patchList(getter, saver) {
      var list = getter();
      var touched = false;
      list.forEach(function (row) {
        if (!row.vehicleId) return;
        var next = fixId(row.vehicleId);
        if (next !== row.vehicleId) {
          row.vehicleId = next;
          touched = true;
        }
      });
      if (touched) saver(list);
    }
    patchList(bookings, saveBookings);
    patchList(fuelRecords, saveFuelRecords);
    patchList(maintenances, saveMaintenances);
    patchList(vehicleRegs, saveVehicleRegs);
    backfillFleetVehicleNames();
  }

  function getBooking(id) {
    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function overlaps(aStart, aEnd, bStart, bEnd) {
    return aStart < bEnd && bStart < aEnd;
  }

  function isAvailable(vehicleId, start, end, exceptId) {
    var list = bookings();
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.vehicleId !== vehicleId) continue;
      if (exceptId && b.id === exceptId) continue;
      if (!ACTIVE_BOOKING[b.status]) continue;
      if (overlaps(start, end, b.startDate, b.endDate)) return false;
    }
    var v = getVehicle(vehicleId);
    return !!(v && v.status === "available");
  }

  /* A car stays occupied until its booking is completed, cancelled, or rejected. */
  function vehicleIsBusy(vehicleId, exceptBookingId) {
    if (!vehicleId) return false;
    return bookings().some(function (b) {
      if (exceptBookingId && b.id === exceptBookingId) return false;
      return b.vehicleId === vehicleId && ACTIVE_BOOKING[b.status];
    });
  }

  function availableVehicles(start, end) {
    return vehicles().filter(function (v) {
      if (v.status !== "available") return false;
      /* With trip dates, only hide cars whose booked ranges overlap — calendar marks the rest red. */
      if (start && end) return isAvailable(v.id, start, end);
      return true;
    });
  }

  var AVAILABILITY_LABELS = {
    available: "Available",
    reserved: "Reserved",
    rented: "Currently rented",
    maintenance: "Under maintenance"
  };
  var RESERVATION_DOWNPAYMENT = 2000;
  var RESERVATION_LEAD_DAYS = 3;

  function isReservationBooking(booking) {
    return !!(booking && (booking.isReservation || booking.kind === "reservation"));
  }

  function amountDueForBooking(booking) {
    if (!booking) return 0;
    if (booking.paymentStatus === "paid") return 0;
    var total = Number(booking.total) || 0;
    if (isReservationBooking(booking)) {
      return Math.min(RESERVATION_DOWNPAYMENT, total > 0 ? total : RESERVATION_DOWNPAYMENT);
    }
    return total;
  }

  /* Latest end date of active bookings overlapping the dates (today when none given); "" when free. */
  function reservedUntil(vehicleId, start, end) {
    if (!start || !end) {
      var now = new Date();
      start = localISODate(now);
      end = localISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    }
    var latest = "";
    bookings().forEach(function (b) {
      if (b.vehicleId === vehicleId && ACTIVE_BOOKING[b.status] && overlaps(start, end, b.startDate, b.endDate)) {
        if (b.endDate > latest) latest = b.endDate;
      }
    });
    return latest;
  }

  /* "available", "reserved", "rented" (any active booking), or "maintenance". */
  function vehicleAvailability(vehicleId, start, end) {
    var v = getVehicle(vehicleId);
    if (!v || v.status !== "available") return "maintenance";
    if (vehicleIsBusy(vehicleId)) return "rented";
    return reservedUntil(vehicleId, start, end) ? "reserved" : "available";
  }

  function requireStaff() {
    if (!NS.auth.hasRole("staff")) throw new Error("Staff access required.");
  }

  function requireAdmin() {
    if (!NS.auth.hasRole("admin")) throw new Error("Admin access required.");
  }

  function quote(vehicleId, start, end, addonIds, options) {
    options = options || {};
    if (!NS.validation.dateRange(start, end)) {
      throw new Error("Choose 1 to 30 days starting today or later.");
    }
    var vehicle = getVehicle(vehicleId);
    if (!vehicle) throw new Error("Vehicle not found.");
    if (vehicle.status !== "available") throw new Error("This vehicle is not available for hire.");
    if (!vehicle.dailyRate) throw new Error("This vehicle has no daily rate yet. Contact us to book it.");
    if (!options.ignoreAvailability && !isAvailable(vehicleId, start, end)) {
      throw new Error("Those dates overlap an existing booking for this car.");
    }
    var days = NS.validation.daysBetween(start, end);
    var selected = [];
    var extras = 0;
    var ids = addonIds || [];
    for (var i = 0; i < ADDONS.length; i++) {
      if (ids.indexOf(ADDONS[i].id) !== -1) {
        selected.push(ADDONS[i]);
        extras += ADDONS[i].daily * days;
      }
    }
    var subtotal = vehicle.dailyRate * days;
    return {
      vehicle: vehicle,
      startDate: start,
      endDate: end,
      days: days,
      addons: selected,
      subtotal: subtotal,
      extras: extras,
      total: subtotal + extras
    };
  }

  /* Any pending / confirmed / ongoing / return_requested booking for this renter (one car at a time). */
  function activeBookingForUser(userId, exceptId) {
    if (!userId) return null;
    var list = bookings();
    var fallback = null;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.userId !== userId) continue;
      if (exceptId && b.id === exceptId) continue;
      if (!ACTIVE_BOOKING[b.status]) continue;
      if (b.status === "ongoing" || b.status === "return_requested") return b;
      if (!fallback) fallback = b;
    }
    return fallback;
  }

  function assertOneCarAtATime(userId, exceptId) {
    var active = activeBookingForUser(userId, exceptId);
    if (!active) return;
    if (active.status === "ongoing" || active.status === "return_requested") {
      throw new Error(
        "This account already has a trip in progress (" +
          active.ref +
          "). Return that vehicle before booking another car."
      );
    }
    throw new Error(
      "You already have an active booking (" +
        active.ref +
        "). One car at a time — finish, pay, or cancel it before starting a new one."
    );
  }

  function ongoingBookingForUser(userId) {
    if (!userId) return null;
    var list = bookings();
    for (var i = 0; i < list.length; i++) {
      if (list[i].userId === userId && list[i].status === "ongoing") return list[i];
    }
    return null;
  }

  function ongoingBookingForVehicle(vehicleId, exceptId) {
    if (!vehicleId) return null;
    var list = bookings();
    for (var i = 0; i < list.length; i++) {
      if (list[i].vehicleId !== vehicleId) continue;
      if (exceptId && list[i].id === exceptId) continue;
      if (list[i].status === "ongoing" || list[i].status === "return_requested") return list[i];
    }
    return null;
  }

  function nextRef() {
    var d = new Date();
    var stamp =
      d.getFullYear() +
      ("0" + (d.getMonth() + 1)).slice(-2) +
      ("0" + d.getDate()).slice(-2);
    return "IDR-" + stamp + "-" + NS.security.randomHex(3).toUpperCase();
  }

  function createBooking(payload, csrf) {
    var me = NS.auth.current();
    if (!me) throw new Error("Sign in to book a car.");
    if (me.status !== "active") throw new Error(NS.auth.DISABLED_MSG || "Your account has been disabled. Please contact the admin.");
    var bookingUserId = me.role === "staff" || me.role === "admin" ? payload.customerId || me.id : me.id;
    if (me.role === "staff" || me.role === "admin") {
      var targetCustomer = NS.auth.userById(bookingUserId);
      if (!targetCustomer || targetCustomer.role !== "customer") throw new Error("Select a customer for this booking.");
    }
    assertOneCarAtATime(bookingUserId);
    var driveMode = payload.driveMode === "chauffeur" ? "chauffeur" : "self";
    var pickup = NS.security.sanitizeText(payload.pickup, 120);
    var dropoff = NS.security.sanitizeText(payload.dropoff, 120);
    var handover = "";
    if (driveMode === "self") {
      pickup = OFFICE_PICKUP;
      handover = payload.handover === "deliver" ? "deliver" : "pickup";
      if (handover === "pickup") {
        dropoff = OFFICE_PICKUP;
      } else if (dropoff.length < 5) {
        throw new Error("Enter where to deliver the car.");
      }
    } else {
      if (pickup.length < 5) throw new Error("Enter a pickup location.");
      if (dropoff.length < 5) throw new Error("Enter a drop-off location.");
    }
    var addonIds = (payload.addons || []).slice();
    if (driveMode === "chauffeur" && addonIds.indexOf("driver") === -1) {
      addonIds.push("driver");
    }

    var q = quote(payload.vehicleId, payload.startDate, payload.endDate, addonIds);
    if (!q.vehicle.apiId) throw new Error("This vehicle is not in the booking system yet. Choose another car.");
    var notes = NS.security.sanitizeText(payload.notes, 400);

    var timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    var pickupTime = String(payload.pickupTime || "");
    var returnTime = String(payload.returnTime || "");
    if (!timePattern.test(pickupTime) || !timePattern.test(returnTime)) {
      throw new Error("Choose a pickup and return time.");
    }

    var passengers = Math.max(1, parseInt(payload.numberOfPassengers, 10) || 1);
    if (q.vehicle.seats && passengers > q.vehicle.seats) {
      throw new Error("This vehicle seats " + q.vehicle.seats + " passengers.");
    }

    var driverInfo = normalizeDriverInfo(driveMode, payload.driverInfo || {}, {
      vehicle: q.vehicle,
      endDate: q.endDate,
      pickupTime: pickupTime,
      returnTime: returnTime
    });
    assertBothPartiesHaveId(
      {
        vehicleId: q.vehicle.id,
        driverInfo: driverInfo,
        id: null
      },
      { allowPending: true }
    );

    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }

    var booking = {
      id: "bkg_" + NS.security.randomHex(8),
      ref: nextRef(),
      userId: bookingUserId,
      vehicleId: q.vehicle.id,
      startDate: q.startDate,
      endDate: q.endDate,
      pickupTime: pickupTime,
      returnTime: returnTime,
      numberOfPassengers: Math.max(1, parseInt(payload.numberOfPassengers, 10) || 1),
      days: q.days,
      pickup: pickup,
      dropoff: dropoff,
      handover: handover,
      driveMode: driveMode,
      driverOption: driveMode === "chauffeur" ? "Chauffeur" : "Self-drive",
      driverDetailsId: null,
      driverInfo: driverInfo,
      fuelBeforeRent: NS.security.sanitizeText(payload.fuelBeforeRent || "Full", 20),
      fuelUponReturn: "",
      addons: q.addons.map(function (a) {
        return a.id;
      }),
      subtotal: q.subtotal,
      extras: q.extras,
      total: q.total,
      isReservation: !!payload.isReservation,
      kind: payload.isReservation ? "reservation" : "booking",
      status: "pending",
      paymentStatus: "unpaid",
      paymentMethod: "",
      payment: null,
      notes: notes,
      pickupPin: driveMode === "self" && handover === "pickup"
        ? null
        : payload.pickupPin && payload.pickupPin.lat != null
          ? payload.pickupPin
          : null,
      dropoffPin: payload.dropoffPin && payload.dropoffPin.lat != null ? payload.dropoffPin : null,
      dateReserve: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      contractAcceptedAt: payload.contractAccepted ? new Date().toISOString() : ""
    };
    if (driveMode === "chauffeur") {
      var driverId = payload.driverDetailsId
        ? NS.security.sanitizeText(payload.driverDetailsId, 40)
        : "";
      var driver = driverId ? getDriver(driverId) : null;
      if (driver && driverIsBusy(driver.id)) driver = null;
      if (!driver) {
        var roster = availableDrivers().filter(function (d) { return d.apiId != null; });
        driver = roster[0] || null;
      }
      if (!driver || driver.status !== "active" || driverIsBusy(driver.id)) {
        throw new Error("No chauffeur is free right now. Choose self-drive, or try again later.");
      }
      booking.driverDetailsId = driver.id;
    }
    if (booking.numberOfPassengers > (q.vehicle.seats || 5)) {
      throw new Error("Passengers exceed this vehicle's capacity (" + q.vehicle.seats + ").");
    }
    if (!payload.contractAccepted) {
      throw new Error("Accept the Car Rental Contract before continuing to payment.");
    }
    assertOneCarAtATime(bookingUserId);
    if (!isAvailable(booking.vehicleId, booking.startDate, booking.endDate)) {
      throw new Error("Those dates overlap an existing booking for this car.");
    }
    var all = bookings();
    booking.queueNo = nextQueueNo(all);
    all.push(booking);
    saveBookings(all);
    audit("booking-create", me.id, booking.ref + " · " + driveMode);
    notifyStaffOfBooking(booking, me);
    return booking;
  }

  function threads() {
    return NS.store.get("threads", []);
  }

  function saveThreads(list) {
    NS.store.set("threads", list);
  }

  function getThread(id) {
    var list = threads();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function pushThreadMessage(thread, fromRole, fromUser, body) {
    thread.messages = thread.messages || [];
    thread.messages.push({
      id: "msg_" + NS.security.randomHex(6),
      fromRole: fromRole,
      fromUserId: fromUser && fromUser.id ? fromUser.id : null,
      fromName: fromUser
        ? NS.security.sanitizeText((fromUser.firstName || "") + " " + (fromUser.lastName || ""), 80)
        : fromRole === "staff"
          ? "iDrive desk"
          : "Guest",
      body: NS.security.sanitizeText(body, 500),
      at: new Date().toISOString()
    });
    thread.updatedAt = new Date().toISOString();
    if (fromRole === "staff" || fromRole === "admin") {
      thread.unreadCustomer = true;
      thread.unreadStaff = false;
    } else {
      thread.unreadStaff = true;
      thread.unreadCustomer = false;
    }
    return thread;
  }

  function saveThread(thread) {
    var list = threads();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === thread.id) {
        list[i] = thread;
        found = true;
        break;
      }
    }
    if (!found) list.unshift(thread);
    saveThreads(list);
    return thread;
  }

  function notifyStaffOfBooking(booking, customer) {
    var existing = threads().filter(function (t) {
      return t.bookingId === booking.id;
    })[0];
    var body =
      "New booking " +
      booking.ref +
      " received. " +
      (booking.driveMode === "chauffeur" ? "Chauffeur" : "Self-drive") +
      ", pickup " +
      booking.pickup +
      " on " +
      booking.startDate +
      ". Payment: " +
      (booking.paymentStatus || "unpaid") +
      ".";
    if (booking.notes) body += " Notes: " + booking.notes;
    if (existing) {
      pushThreadMessage(existing, "customer", customer, body);
      return saveThread(existing);
    }
    var thread = {
      id: "thd_" + NS.security.randomHex(8),
      kind: "booking",
      topic: "Booking " + booking.ref,
      bookingId: booking.id,
      bookingRef: booking.ref,
      customerId: customer.id,
      customerName: NS.security.sanitizeText((customer.firstName || "") + " " + (customer.lastName || ""), 80),
      customerEmail: customer.email || "",
      customerPhone: customer.phone || "",
      status: "open",
      unreadStaff: true,
      unreadCustomer: false,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    pushThreadMessage(thread, "customer", customer, body);
    audit("inbox", customer.id, "Desk received booking " + booking.ref);
    return saveThread(thread);
  }

  function sendContact(payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    var me = NS.auth.current();
    var name = NS.security.sanitizeText(payload.name, 60);
    var email = NS.security.sanitizeEmail(payload.email);
    var topic = NS.security.sanitizeText(payload.topic, 40) || "Message";
    var body = NS.security.sanitizeText(payload.message, 500);
    if (!name) throw new Error("Name is required.");
    if (!NS.validation.email(email)) throw new Error("Valid email is required.");
    if (body.length < 12) throw new Error("Please write a short message.");

    var thread = {
      id: "thd_" + NS.security.randomHex(8),
      kind: "contact",
      topic: topic,
      bookingId: null,
      bookingRef: "",
      customerId: me && me.role === "customer" ? me.id : null,
      customerName: name,
      customerEmail: email,
      customerPhone: me ? me.phone || "" : "",
      status: "open",
      unreadStaff: true,
      unreadCustomer: false,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    pushThreadMessage(thread, "customer", me || { firstName: name, lastName: "", id: null }, body);
    audit("inbox", me ? me.id : "guest", "Contact: " + topic);
    return saveThread(thread);
  }

  function replyToThread(threadId, body, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    var me = NS.auth.current();
    if (!me) throw new Error("Sign in to send a message.");
    var text = NS.security.sanitizeText(body, 500);
    if (text.length < 2) throw new Error("Write a short reply.");
    var thread = getThread(threadId);
    if (!thread) throw new Error("Conversation not found.");
    var isStaff = NS.auth.hasRole("staff");
    if (!isStaff && thread.customerId && thread.customerId !== me.id) {
      throw new Error("You cannot reply to this conversation.");
    }
    if (!isStaff && me.role !== "customer") throw new Error("Sign in as a customer to reply.");
    pushThreadMessage(thread, isStaff ? "staff" : "customer", me, text);
    audit("inbox-reply", me.id, thread.topic);
    return saveThread(thread);
  }

  function markThreadRead(threadId) {
    var me = NS.auth.current();
    if (!me) return null;
    var thread = getThread(threadId);
    if (!thread) return null;
    if (NS.auth.hasRole("staff")) thread.unreadStaff = false;
    else if (thread.customerId === me.id) thread.unreadCustomer = false;
    return saveThread(thread);
  }

  function staffThreads() {
    if (!NS.auth.hasRole("staff")) throw new Error("Staff access required.");
    return threads().slice().sort(function (a, b) {
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    });
  }

  function myThreads() {
    var me = NS.auth.current();
    if (!me) return [];
    return threads()
      .filter(function (t) {
        return t.customerId === me.id || t.customerEmail === me.email;
      })
      .sort(function (a, b) {
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      });
  }

  function staffUnreadCount() {
    if (!NS.auth.hasRole("staff")) return 0;
    /* Inbox badge = actionable desk work (matches inbox.html), not ghost threads. */
    var pending = 0;
    try {
      pending = incomingBookings().length;
    } catch (e) {
      pending = 0;
    }
    var returns = 0;
    try {
      returns = pendingReturns().length;
    } catch (e2) {
      returns = 0;
    }
    return pending + returns;
  }

  function incomingBookings() {
    if (!NS.auth.hasRole("staff")) throw new Error("Staff access required.");
    return fifoOrder().filter(function (b) {
      return b.status === "pending";
    });
  }

  function ensureBookingThread(bookingId) {
    requireStaff();
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var existing = threads().filter(function (t) {
      return t.bookingId === booking.id;
    })[0];
    if (existing) return existing;
    var customer = NS.auth.userById(booking.userId) || {
      id: booking.userId,
      firstName: "Customer",
      lastName: "",
      email: "",
      phone: ""
    };
    return notifyStaffOfBooking(booking, customer);
  }

  function localISODate(d) {
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  function scrubServerWording(text) {
    return String(text || "")
      .replace(/\bthe server\b/gi, "iDrive")
      .replace(/\bour server\b/gi, "iDrive")
      .replace(/\bserver\b/gi, "desk")
      .replace(/\s+/g, " ")
      .trim();
  }

  function apiErrorMessage(err) {
    var errors = err && err.data && err.data.errors;
    var raw;
    if (!errors) {
      raw = (err && err.message) || "Could not save the booking. Try again.";
    } else {
      raw = Object.keys(errors)
        .map(function (k) {
          return errors[k].join(" ");
        })
        .join(" ");
    }
    return scrubServerWording(raw);
  }

  /*
   * Customers are real accounts on the server: signing in gives the local copy its server id (apiId).
   * Resolves to that users.id. The browser can no longer create or look up accounts by email.
   */
  function ensureCustomerOnApi(userId) {
    if (!NS.api) return Promise.reject(new Error("API client not loaded."));
    var user = NS.store.get("users", []).filter(function (u) {
      return u.id === userId;
    })[0];
    if (!user) return Promise.reject(new Error("Customer account not found."));
    if (user.role !== "customer") return Promise.reject(new Error("Bookings must belong to a customer account."));
    if (user.apiId != null) return Promise.resolve(user.apiId);
    return Promise.reject(new Error("Please sign in again to continue."));
  }

  /*
   * Location + addon lookups. The app models locations as plain strings and addons by
   * string id ("driver"). The backend keys them by integer id, so we fetch
   * once and cache name/key -> id maps for the current page.
   */
  var _refCache = { locations: null, addons: null };

  function ensureRefMaps() {
    if (!NS.api) return Promise.reject(new Error("API client not loaded."));
    if (_refCache.locations && _refCache.addons) return Promise.resolve(_refCache);
    return Promise.all([NS.api.locations.all(), NS.api.addons.all()]).then(function (res) {
      var locMap = {};
      (res[0] || []).forEach(function (l) {
        locMap[String(l.name).trim().toLowerCase()] = l.location_id;
      });
      var addonMap = {};
      (res[1] || []).forEach(function (a) {
        /* match by code or name so local string ids line up with backend rows */
        if (a.code) addonMap[String(a.code).trim().toLowerCase()] = a.addon_id;
        if (a.name) addonMap[String(a.name).trim().toLowerCase()] = a.addon_id;
      });
      _refCache.locations = locMap;
      _refCache.addons = addonMap;
      return _refCache;
    });
  }

  function locationId(name) {
    if (!_refCache.locations) return null;
    return _refCache.locations[String(name || "").trim().toLowerCase()] || null;
  }

  function firstLocationId(names) {
    for (var i = 0; i < names.length; i++) {
      var id = locationId(names[i]);
      if (id) return id;
    }
    return null;
  }

  /* Local addon string ids mapped to likely backend names, as a fallback match. */
  var ADDON_NAME_BY_ID = {
    driver: "professional driver"
  };

  function addonId(localId) {
    if (!_refCache.addons) return null;
    var key = String(localId || "").trim().toLowerCase();
    return _refCache.addons[key] || _refCache.addons[ADDON_NAME_BY_ID[key] || ""] || null;
  }

  /* Builds the backend renter_document object from a local booking's driverInfo. */
  function renterDocumentBody(booking) {
    var info = booking.driverInfo || {};
    var body = {};
    var licenseName = info.licenseName || info.fullName || "";
    if (licenseName) body.license_name = licenseName;
    if (info.idType) body.id_type = info.idType;
    if (info.idNumber) body.id_number = info.idNumber;
    if (info.idExpiry) body.id_expiry = info.idExpiry;
    if (info.idPhoto) body.id_photo = info.idPhoto;
    var codes = info.dl_codes || info.licenseClass || "";
    var licenseNo = info.license_no || info.licenseNo || "";
    var licenseExpiry = info.license_expiry || info.licenseExpiry || "";
    var licenseAddress = info.licenseAddress || info.address || "";
    if (codes) body.dl_codes = codes;
    if (licenseNo) body.license_no = licenseNo;
    if (licenseExpiry) body.license_expiry = licenseExpiry;
    if (licenseAddress) body.license_address = licenseAddress;
    if (info.emergencyPhone || info.phone) {
      body.emergency_phone = NS.validation.normalizePhone(info.emergencyPhone || info.phone || "") || info.emergencyPhone || info.phone;
    }
    if (info.licensePhoto) body.license_photo = info.licensePhoto;
    if (info.birthdate) body.birthdate = info.birthdate;
    if (info.parentName) body.parent_name = info.parentName;
    if (info.parentPhone) body.parent_phone = NS.validation.normalizePhone(info.parentPhone || "") || info.parentPhone;
    if (info.parentIdPhoto) body.parent_id_photo = info.parentIdPhoto;
    if (info.parentConsentAt) body.parent_consent_at = info.parentConsentAt;
    if (info.privacyAcceptedAt) body.privacy_accepted_at = info.privacyAcceptedAt;
    if (!Object.keys(body).length) return null;
    return body;
  }

  /* Saves a local booking to Laravel; the local copy is discarded if the server rejects it. */
  function pushBookingToApi(bookingId) {
    var booking = getBooking(bookingId);
    if (!booking) return Promise.reject(new Error("Booking not found."));
    var vehicle = getVehicle(booking.vehicleId);
    var driver = booking.driverDetailsId ? getDriver(booking.driverDetailsId) : null;
    function discard(err) {
      saveBookings(
        bookings().filter(function (b) {
          return b.id !== bookingId;
        })
      );
      saveThreads(
        threads().filter(function (t) {
          return t.bookingId !== bookingId;
        })
      );
      throw new Error(apiErrorMessage(err) || "Could not save the booking. Try again.");
    }
    try {
      assertOneCarAtATime(booking.userId, booking.id);
      if (!isAvailable(booking.vehicleId, booking.startDate, booking.endDate, booking.id)) {
        throw new Error("Those dates overlap an existing booking for this car.");
      }
      if (!vehicle || vehicle.apiId == null) {
        throw new Error("This car is not available to book right now. Refresh the page and pick the car again.");
      }
    } catch (precheck) {
      return discard(precheck);
    }
    return Promise.all([ensureCustomerOnApi(booking.userId), ensureRefMaps()]).then(function (res) {
      var apiUserId = res[0];
      var addonIds = (booking.addons || [])
        .map(addonId)
        .filter(function (x) { return x != null; });
      var officeLocId = locationId("iDrive CDO Main Office");
      var pickupLocId = firstLocationId([
        booking.pickup,
        OFFICE_PICKUP,
        "iDrive CDO Main Office"
      ]) || officeLocId;
      var dropLocId = firstLocationId([booking.dropoff]) || pickupLocId || officeLocId;
      if (!pickupLocId || !dropLocId) {
        throw new Error("Pickup location is not ready. Refresh the page and try again.");
      }
      var notes = booking.notes || "";
      if (booking.driveMode !== "chauffeur") {
        var deliverLine =
          booking.handover === "deliver" && booking.dropoff
            ? "Deliver to: " + booking.dropoff
            : "Pick up at: " + OFFICE_PICKUP;
        if (notes.indexOf("Deliver to:") === -1 && notes.indexOf("Pick up at:") === -1) {
          notes = notes ? deliverLine + "\n" + notes : deliverLine;
        }
      } else if (booking.driveMode === "chauffeur") {
        var routeLine = "Pickup: " + (booking.pickup || "") + " · Drop-off: " + (booking.dropoff || "");
        if (notes.indexOf("Pickup:") === -1) notes = notes ? routeLine + "\n" + notes : routeLine;
      }
      if (notes.length > 1000) notes = notes.slice(0, 1000);
      var body = {
        vehicle_id: vehicle.apiId,
        user_id: apiUserId,
        driver_id: driver && driver.apiId != null ? driver.apiId : null,
        drive_mode: booking.driveMode === "chauffeur" ? "chauffeur" : "self",
        start_date: booking.startDate,
        end_date: booking.endDate,
        pickup_time: booking.pickupTime,
        return_time: booking.returnTime,
        pickup_location_id: pickupLocId,
        dropoff_location_id: dropLocId,
        number_of_passengers: booking.numberOfPassengers,
        fuel_before_rent: booking.fuelBeforeRent || "Full",
        subtotal: booking.subtotal,
        payment_status: "unpaid",
        notes: notes || null,
        date_reserve: new Date().toISOString(),
        addon_ids: addonIds
      };
      var doc = renterDocumentBody(booking);
      if (doc) body.renter_document = doc;
      return NS.api.bookings.create(body, { timeoutMs: 60000 });
    }).then(function (saved) {
      var all = bookings();
      for (var i = 0; i < all.length; i++) {
        if (all[i].id === bookingId) {
          all[i].apiId = saved.booking_id;
          all[i].updatedAt = new Date().toISOString();
        }
      }
      saveBookings(all);
      return saved;
    }, discard);
  }

  var GOVERNMENT_ID_TYPES = ["National ID", "Passport", "UMID", "Postal ID"];

  function assertPhoto(dataUrl, label, maxLen) {
    var photo = typeof dataUrl === "string" ? dataUrl.trim() : "";
    if (!photo) throw new Error("Upload " + label + ".");
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(photo)) {
      throw new Error(label + " must be a JPG, PNG, or WebP image.");
    }
    if (photo.length > (maxLen || 750000)) {
      throw new Error(label + " is too large. Choose a clearer, smaller photo.");
    }
    return photo;
  }

  function assertIdentity(info) {
    var fullName = NS.security.sanitizeText(info.fullName, 80);
    var phone = NS.validation.normalizePhone(info.phone || "");
    var email = NS.security.sanitizeEmail(info.email || "");
    if (!fullName || fullName.length < 3) throw new Error("Enter your full name.");
    if (!NS.validation.phMobile(phone)) throw new Error("Enter a Philippine mobile number (09XXXXXXXXX).");
    if (!NS.validation.email(email)) throw new Error("Enter a valid email address.");
    var ocrNames = Array.isArray(info.ocrNames) ? info.ocrNames.filter(Boolean) : [];
    var i;
    for (i = 0; i < ocrNames.length; i++) {
      for (var j = i + 1; j < ocrNames.length; j++) {
        if (!NS.validation.namesMatch(ocrNames[i], ocrNames[j])) {
          throw new Error(
            "The names on the uploaded IDs do not match each other. Upload matching IDs or correct the details before continuing to payment."
          );
        }
      }
    }
    var nameMismatch = ocrNames.some(function (ocrName) {
      return ocrName && !NS.validation.namesMatch(fullName, ocrName);
    });
    if (nameMismatch && !info.mismatchAck) {
      throw new Error("The ID does not match the name you typed. Correct the form, or confirm that you reviewed the mismatch.");
    }
    return {
      fullName: fullName,
      phone: phone,
      email: email,
      extracted: {
        names: ocrNames.filter(Boolean).slice(0, 4)
      }
    };
  }

  function assertGovernmentId(info, endDate) {
    var idType = NS.security.sanitizeText(info.idType, 40);
    var idNumber = NS.security.sanitizeText(info.idNumber, 30).toUpperCase().replace(/\s+/g, "");
    var idExpiry = NS.security.sanitizeText(info.idExpiry, 10);
    if (GOVERNMENT_ID_TYPES.indexOf(idType) === -1) throw new Error("Choose which ID you have.");
    if (!NS.validation.idNumberForType(idType, idNumber)) {
      throw new Error("Enter a " + idType + " number (" + NS.validation.idNumberHint(idType) + ").");
    }
    if (!NS.validation.futureDate(idExpiry) || (endDate && idExpiry < endDate)) {
      throw new Error("This government ID is expired or expires before the vehicle is returned.");
    }
    return {
      idType: idType,
      idNumber: idNumber,
      idExpiry: idExpiry,
      idIssue: NS.security.sanitizeText(info.idIssue || "", 10)
    };
  }

  function ageFromBirthdate(iso) {
    if (!iso) return null;
    var born = new Date(String(iso) + "T00:00:00");
    if (isNaN(born.getTime())) return null;
    var now = new Date();
    var age = now.getFullYear() - born.getFullYear();
    var md = now.getMonth() - born.getMonth();
    if (md < 0 || (md === 0 && now.getDate() < born.getDate())) age -= 1;
    return age;
  }

  function applyPrivacyAndParent(info, who) {
    if (!info.privacyConsent) {
      throw new Error("Accept the Data Privacy notice before continuing to payment.");
    }
    who.privacyAcceptedAt = new Date().toISOString();
    var birthdate = NS.security.sanitizeText(info.birthdate || "", 10);
    if (!birthdate) throw new Error("Enter your birth date so we can check if parent consent is needed.");
    who.birthdate = birthdate;
    var age = ageFromBirthdate(birthdate);
    if (age != null && age <= 17) {
      var parentName = NS.security.sanitizeText(info.parentName || "", 80);
      var parentPhone = NS.validation.normalizePhone(info.parentPhone || "");
      if (!parentName) throw new Error("Enter the parent or guardian name.");
      if (!NS.validation.phMobile(parentPhone)) throw new Error("Enter the parent or guardian mobile number (09XXXXXXXXX).");
      if (!info.parentConsent) throw new Error("The parent or guardian must tick the consent box.");
      who.parentName = parentName;
      who.parentPhone = parentPhone;
      who.parentIdPhoto = assertPhoto(info.parentIdPhoto, "a valid ID of the parent or guardian", 750000);
      who.parentConsentAt = new Date().toISOString();
    }
    return who;
  }

  function hasValidIdInfo(info) {
    if (!info) return false;
    var photo = !!(info.idPhoto || info.licensePhoto);
    var number = !!(info.idNumber || info.license_no || info.licenseNo);
    return photo && number;
  }

  function bookedRanges(vehicleId, exceptId) {
    return bookings()
      .filter(function (b) {
        return b.vehicleId === vehicleId && ACTIVE_BOOKING[b.status] && b.id !== exceptId;
      })
      .map(function (b) {
        return { start: b.startDate, end: b.endDate, status: b.status, ref: b.ref };
      });
  }

  /* ISO dates held by active bookings (start inclusive, end exclusive — same as overlap rules). */
  function occupiedDateMap(vehicleId, exceptId) {
    var map = {};
    bookedRanges(vehicleId, exceptId).forEach(function (r) {
      if (!r.start || !r.end) return;
      var cur = new Date(r.start + "T12:00:00");
      var end = new Date(r.end + "T12:00:00");
      if (isNaN(cur.getTime()) || isNaN(end.getTime())) return;
      while (cur < end) {
        map[localISODate(cur)] = { status: r.status, ref: r.ref, start: r.start, end: r.end };
        cur.setDate(cur.getDate() + 1);
      }
    });
    return map;
  }

  function assertBothPartiesHaveId(booking, options) {
    options = options || {};
    if (!booking || !booking.vehicleId) return;
    var current = ongoingBookingForVehicle(booking.vehicleId, booking.id);
    if (!current) return;
    if (!hasValidIdInfo(booking.driverInfo)) {
      throw new Error("This car is currently in use. Upload a valid ID for the new renter before the booking is confirmed.");
    }
    if (!hasValidIdInfo(current.driverInfo) && !options.allowPending) {
      throw new Error(
        "This car is in use and the current renter has no valid ID on file. Staff must collect that ID before another booking is confirmed."
      );
    }
  }

  function normalizeDriverInfo(driveMode, info, context) {
    context = context || {};
    info = info || {};
    if (!info.agreed) throw new Error("Agree to the rental terms before continuing to payment.");

    if (driveMode === "chauffeur") {
      var who = applyPrivacyAndParent(info, assertIdentity(info));
      var gov = assertGovernmentId(info, context.endDate);
      who.idType = gov.idType;
      who.idNumber = gov.idNumber;
      who.idExpiry = gov.idExpiry;
      who.idIssue = gov.idIssue;
      who.idPhoto = assertPhoto(info.idPhoto, "a photo of your government ID", 750000);
      var chauffeurAddress = NS.security.sanitizeText(info.address || info.licenseAddress || "", 120);
      if (!chauffeurAddress) throw new Error("Enter your address.");
      who.address = chauffeurAddress;
      who.licenseAddress = chauffeurAddress;
      who.itinerary = NS.security.sanitizeText(info.itinerary, 180);
      if (!who.itinerary) throw new Error("Enter the itinerary or destination.");
      who.agreed = true;
      return who;
    }

    var renter = applyPrivacyAndParent(info, assertIdentity(info));
    var address = NS.security.sanitizeText(info.address, 120);
    if (!address) throw new Error("Enter your address.");
    var codes = NS.security.sanitizeText(info.dl_codes || info.licenseClass || "", 40);
    var licenseNo = NS.validation.normalizeLicense(info.license_no || info.licenseNo || "");
    var licenseExpiry = NS.security.sanitizeText(info.license_expiry || info.licenseExpiry || "", 10);
    if (!codes) throw new Error("Enter the DL codes.");
    if (!licenseNo) throw new Error("Enter the license number.");
    if (!licenseExpiry) throw new Error("Enter the expiration date.");
    if (!NS.validation.idNumberForType("Driver's License", licenseNo)) {
      throw new Error("Enter a driver's license number (like N04-12-345678).");
    }
    if (!NS.validation.futureDate(licenseExpiry)) {
      throw new Error("The expiration date must be a valid date that has not already passed.");
    }
    if (context.endDate && licenseExpiry < context.endDate) {
      throw new Error("This license expires before the vehicle is returned.");
    }
    var fit = NS.validation.licenseFitsVehicle(codes, codes, context.vehicle);
    if (!fit.ok) throw new Error(fit.message);
    if (NS.validation.daylightBlocked(codes, context.pickupTime, context.returnTime)) {
      throw new Error("This license is limited to daylight driving. Choose pickup and return times between 05:00 and 18:00.");
    }

    var second = assertGovernmentId(info, context.endDate);
    renter.address = address;
    renter.dl_codes = codes;
    renter.license_no = licenseNo;
    renter.license_expiry = licenseExpiry;
    renter.licenseClass = codes;
    renter.licenseNo = licenseNo;
    renter.licenseExpiry = licenseExpiry;
    renter.licenseName = renter.fullName;
    renter.licenseAddress = address;
    renter.emergencyPhone = renter.phone;
    renter.licensePhoto = assertPhoto(info.licensePhoto, "a photo of your driver's license", 750000);
    renter.idType = second.idType;
    renter.idNumber = second.idNumber;
    renter.idExpiry = second.idExpiry;
    renter.idIssue = second.idIssue;
    renter.idPhoto = assertPhoto(info.idPhoto, "a photo of your second valid ID", 750000);
    renter.agreed = true;
    return renter;
  }

  function assertBookingAccess(booking) {
    var me = NS.auth.current();
    if (!me) throw new Error("Sign in required.");
    if (me.role === "admin" || me.role === "staff") return me;
    if (booking.userId !== me.id) throw new Error("You cannot access this booking.");
    return me;
  }

  /* Staff, the renter, or the driver assigned to this trip. */
  function partyForBooking(booking) {
    var me = NS.auth.current();
    if (!me) throw new Error("Sign in required.");
    if (me.role === "admin" || me.role === "staff") return me;
    if (me.role === "driver") {
      var assigned = currentDriver();
      if (assigned && booking.driverDetailsId === assigned.id) return me;
      throw new Error("This trip is not assigned to you.");
    }
    if (booking.userId !== me.id) throw new Error("You cannot access this booking.");
    return me;
  }

  function payBooking(bookingId, payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = assertBookingAccess(booking);
    if (booking.paymentStatus === "paid") throw new Error("This booking is already paid.");
    if (booking.status === "cancelled" || booking.status === "rejected") {
      throw new Error("This booking cannot be paid.");
    }

    var method = payload && payload.method === "cashless" ? "cashless" : "cash";
    var payment;

    var dueAmount = amountDueForBooking(booking);
    var nowIso = new Date().toISOString();

    if (method === "cashless") {
      var receipt = assertPhoto(payload.receipt, "your Instapay payment receipt", 750000);
      payment = {
        method: "cashless",
        brand: "Instapay",
        last4: "QR",
        holder: ((me.firstName || "") + " " + (me.lastName || "")).trim(),
        receipt: receipt,
        authCode: "QR" + NS.security.randomHex(3).toUpperCase(),
        amount: dueAmount,
        paidAt: nowIso
      };
      booking.payment = payment;
      booking.paymentMethod = "cashless";
      booking.paymentStatus = "paid";
      booking.updatedAt = nowIso;
      audit("payment", me.id, booking.ref + " cashless Instapay QR");
    } else {
      /* Cash is only a promise to pay at the desk — stays unpaid until staff records it. */
      if (!payload.confirmed) throw new Error("Confirm that you will pay in cash at pickup or the desk.");
      if (booking.payment && booking.payment.method === "cash" && booking.payment.awaitingDesk) {
        return booking;
      }
      payment = {
        method: "cash",
        brand: "Cash",
        last4: "CASH",
        holder: ((me.firstName || "") + " " + (me.lastName || "")).trim(),
        authCode: "CASH" + NS.security.randomHex(3).toUpperCase(),
        amount: dueAmount,
        awaitingDesk: true,
        chosenAt: nowIso,
        paidAt: ""
      };
      booking.payment = payment;
      booking.paymentMethod = "cash";
      booking.paymentStatus = "unpaid";
      booking.updatedAt = nowIso;
      audit("payment", me.id, booking.ref + " cash chosen · awaiting desk");
    }

    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
    saveBookings(list);

    if (method === "cashless") {
      var paymentRow = {
        id: "pay_" + NS.security.randomHex(6),
        bookingId: booking.id,
        bookingRef: booking.ref,
        amount: dueAmount,
        paymentMethod: "cashless",
        referenceNumber: payment.authCode,
        paymentDate: payment.paidAt,
        paymentStatus: "paid",
        brand: payment.brand,
        receipt: payment.receipt || "",
        createdAt: payment.paidAt
      };
      var pays = payments();
      pays.unshift(paymentRow);
      savePayments(pays);
      if (booking.apiId != null) {
        pushToApi("payments", "payments", paymentRow, {
          booking_id: booking.apiId,
          amount: dueAmount,
          payment_method: "cashless",
          brand: payment.brand,
          account_last4: null,
          holder: payment.holder || null,
          reference_number: payment.authCode,
          payment_date: nowIso,
          payment_status: "paid",
          receipt: payment.receipt || null
        }, "payment_id");
        if (NS.api) {
          NS.api.bookings.update(booking.apiId, {
            payment_status: "paid",
            payment_method: "cashless"
          }).catch(function () {});
        }
      }
    } else if (booking.apiId != null && NS.api) {
      /* Tell the API the renter chose cash, but do not mark paid. */
      NS.api.bookings.update(booking.apiId, {
        payment_status: "unpaid",
        payment_method: "cash"
      }).catch(function () {});
    }

    var payer = NS.auth.userById(booking.userId) || me;
    var payNote =
      method === "cashless"
        ? "Payment received for " + booking.ref + " via Instapay QR."
        : "Cash payment chosen for " + booking.ref + ". Awaiting desk confirmation.";
    var payThread = threads().filter(function (t) {
      return t.bookingId === booking.id;
    })[0];
    if (payThread) {
      pushThreadMessage(payThread, "customer", payer, payNote);
      saveThread(payThread);
    }
    audit(
      "payment-desk",
      me.id,
      booking.ref + (method === "cashless" ? " paid · desk notified" : " cash pending · desk notified")
    );
    return booking;
  }

  var CANCEL_REASONS = ["Change of plans", "Booked the wrong dates", "Found another car", "Other"];

  function serverUserId(localId) {
    var list = NS.store.get("users", []);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === localId && list[i].apiId != null) return list[i].apiId;
    }
    return null;
  }

  function assertCustomerCanCancel(booking, me) {
    if (!me) throw new Error("Sign in to cancel this booking.");
    if (me.role !== "customer" || booking.userId !== me.id) {
      throw new Error("You can only cancel your own booking.");
    }
    if (booking.status === "cancelled") throw new Error("This booking is already cancelled.");
    if (booking.paymentStatus === "paid") {
      throw new Error("This booking is already paid and can no longer be cancelled.");
    }
    if (booking.status === "confirmed") {
      throw new Error("This booking is already confirmed and can no longer be cancelled.");
    }
    if (booking.status !== "pending") throw new Error("This booking can no longer be cancelled.");
  }

  function cancelBooking(bookingId, reason, note, csrf) {
    return new Promise(function (resolve, reject) {
      try {
        if (csrf) NS.security.assertCsrf(csrf);
        else NS.security.issueCsrf();
      } catch (csrfErr) {
        NS.security.issueCsrf();
      }
      try {
        var booking = getBooking(bookingId);
        if (!booking) throw new Error("Booking not found.");
        var me = assertBookingAccess(booking);
        assertCustomerCanCancel(booking, me);
        reason = NS.security.sanitizeText(reason, 40);
        note = NS.security.sanitizeText(note || "", 240);
        if (CANCEL_REASONS.indexOf(reason) === -1) throw new Error("Choose a reason from the list.");
        if (reason === "Other" && !note) throw new Error("Type your reason when you choose Other.");
        if (booking.apiId == null || !NS.api) throw new Error("This booking is not synced yet, so it cannot be cancelled.");
        var userId = serverUserId(me.id);
        if (userId == null) throw new Error("Sign in again so this cancellation can be saved.");
        NS.api.post("/bookings/" + encodeURIComponent(booking.apiId) + "/cancel", {
          user_id: userId,
          reason: reason,
          reason_note: reason === "Other" ? note : null
        }).then(function (saved) {
          booking.status = "cancelled";
          booking.cancelReason = (saved && saved.cancel_reason) || (reason === "Other" ? note : reason);
          booking.cancelledAt = (saved && saved.cancelled_at) || new Date().toISOString();
          booking.updatedAt = (saved && saved.updated_at) || booking.cancelledAt;
          var list = bookings();
          for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
          saveBookings(list);
          audit("booking-status", me.id, booking.ref + " cancelled · " + booking.cancelReason);
          resolve(booking);
        }, function (err) {
          reject(new Error(apiErrorMessage(err)));
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function setBookingStatus(bookingId, status, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    var allowed = {
      pending: ["confirmed", "rejected"],
      confirmed: ["ongoing", "return_requested"],
      ongoing: ["return_requested", "completed"],
      return_requested: ["completed", "ongoing"],
      rejected: [],
      cancelled: [],
      completed: []
    };
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = partyForBooking(booking);
    var next = NS.security.sanitizeText(status, 20);
    if (next === "cancelled") {
      assertCustomerCanCancel(booking, me);
      throw new Error("Tell us why you are cancelling.");
    }
    if ((allowed[booking.status] || []).indexOf(next) === -1) {
      throw new Error("That status change is not allowed.");
    }
    if (next === "return_requested") {
      var assignedDriver = currentDriver();
      var driverOwns = me.role === "driver" && assignedDriver && booking.driverDetailsId === assignedDriver.id;
      if (me.role !== "customer" && !NS.auth.hasRole("staff") && !driverOwns) {
        throw new Error("Sign in as the renter or the assigned driver to return this vehicle.");
      }
      if (me.role === "customer" && booking.userId !== me.id) {
        throw new Error("You can only return your own vehicle.");
      }
    }
    if (
      (next === "confirmed" || next === "rejected" || next === "ongoing") &&
      !NS.auth.hasRole("staff")
    ) {
      throw new Error("Staff must process this status.");
    }
    if (next === "completed" && !NS.auth.hasRole("staff")) {
      throw new Error("Staff must approve the return at the desk.");
    }
    if (next === "confirmed") {
      assertBothPartiesHaveId(booking);
      assertOneCarAtATime(booking.userId, booking.id);
      if (!isAvailable(booking.vehicleId, booking.startDate, booking.endDate, booking.id)) {
        throw new Error("This car is already reserved for some of those dates.");
      }
    }
    if (next === "ongoing") {
      if (!booking.startRequestedAt) {
        throw new Error("Wait for a start request before approving this trip.");
      }
      assertOneCarAtATime(booking.userId, booking.id);
    }
    var previousStatus = booking.status;
    booking.status = next;
    booking.updatedAt = new Date().toISOString();
    if (next === "return_requested" || (next === "completed" && previousStatus === "ongoing" && !NS.auth.hasRole("staff"))) {
      booking.returnRequestedAt = new Date().toISOString();
      booking.returnRequestedBy = me.id;
    }
    if (next === "completed") {
      booking.returnedAt = new Date().toISOString();
      booking.returnedBy = me.id;
    }
    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
    saveBookings(list);
    var apiPush = pushBookingStatusToApi(booking);
    audit("booking-status", me.id, booking.ref + " → " + next);

    var statusThread = threads().filter(function (t) {
      return t.bookingId === booking.id;
    })[0];
    if (!statusThread && (next === "return_requested" || next === "completed")) {
      var customer = NS.auth.userById(booking.userId) || me;
      statusThread = openReturnThread(booking, customer, next === "return_requested");
    }
    if (statusThread) {
      var note;
      if (next === "return_requested") {
        note =
          "Customer requested vehicle return for " +
          booking.ref +
          " at " +
          (booking.dropoff || "the return location") +
          ". Please accept the return at the desk.";
      } else if (next === "completed" && !NS.auth.hasRole("staff")) {
        note = "Vehicle returned for " + booking.ref + ". The trip is complete.";
      } else if (next === "completed") {
        note = "Desk completed " + booking.ref + ".";
      } else if (NS.auth.hasRole("staff")) {
        note = "Desk updated booking " + booking.ref + " to " + next + ".";
      } else {
        note = "Customer updated booking " + booking.ref + " to " + next + ".";
      }
      pushThreadMessage(
        statusThread,
        NS.auth.hasRole("staff") && next !== "return_requested" ? "staff" : "customer",
        me,
        note
      );
      if (next === "return_requested") {
        statusThread.unreadStaff = true;
        statusThread.kind = "return";
        statusThread.topic = "Return · " + booking.ref;
      }
      saveThread(statusThread);
    }
    if (next === "return_requested" && booking.apiId == null && NS.ui && NS.ui.toast) {
      NS.ui.toast("Return saved here, but this booking is not synced yet. Staff may not see it until it syncs.", "err");
    }
    booking._statusPush = apiPush;
    return booking;
  }

  /* Desk-only: hides the booking from sync/UI; Laravel sets deleted_at (row stays in Postgres). */
  function removeBookingFromDesk(bookingId, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    requireStaff();
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (ACTIVE_BOOKING[booking.status]) {
      throw new Error("Cancel, reject, or complete this booking before removing it.");
    }
    var ref = booking.ref;
    var apiId = booking.apiId;
    var drop = function () {
      saveBookings(
        bookings().filter(function (b) {
          return b.id !== bookingId;
        })
      );
      audit("booking-remove", NS.auth.current().id, ref);
    };
    if (apiId != null && NS.api) {
      return NS.api.bookings.remove(apiId).then(drop, function (err) {
        warnApiFailure(err);
        throw err;
      });
    }
    drop();
    return Promise.resolve();
  }

  function openReturnThread(booking, customer, asReturn) {
    var existing = threads().filter(function (t) {
      return t.bookingId === booking.id;
    })[0];
    if (existing) {
      if (asReturn) {
        existing.kind = "return";
        existing.topic = "Return · " + booking.ref;
        existing.unreadStaff = true;
        existing.status = "open";
        saveThread(existing);
      }
      return existing;
    }
    var thread = {
      id: "thd_" + NS.security.randomHex(8),
      kind: asReturn ? "return" : "booking",
      topic: asReturn ? "Return · " + booking.ref : "Booking " + booking.ref,
      bookingId: booking.id,
      bookingRef: booking.ref,
      customerId: customer.id,
      customerName: NS.security.sanitizeText((customer.firstName || "") + " " + (customer.lastName || ""), 80),
      customerEmail: customer.email || "",
      customerPhone: customer.phone || "",
      status: "open",
      unreadStaff: true,
      unreadCustomer: false,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    return saveThread(thread);
  }

  function requestTripStart(bookingId, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = partyForBooking(booking);
    if (booking.status !== "confirmed") throw new Error("This trip is not ready to start.");
    if (booking.paymentStatus !== "paid") throw new Error("The trip can start once the booking is paid.");
    if (booking.startRequestedAt) throw new Error("A start request is already waiting for the desk.");
    booking.startRequestedAt = new Date().toISOString();
    booking.updatedAt = booking.startRequestedAt;
    persistBooking(booking);
    var apiId = resolveBookingApiId(booking);
    var apiPush = null;
    if (apiId != null && NS.api) {
      apiPush = NS.api.bookings.update(apiId, { start_requested_at: booking.startRequestedAt }).catch(function (err) {
        console.warn("iDrive: start request was not saved to the server.", err);
        if (NS.ui && NS.ui.toast) NS.ui.toast("Could not save the start request: " + apiErrorMessage(err), "err");
        return null;
      });
    }
    audit("booking-start-request", me.id, booking.ref);
    var thread = threads().filter(function (t) { return t.bookingId === booking.id; })[0];
    if (!thread) {
      var customer = NS.auth.userById(booking.userId) || me;
      thread = openReturnThread(booking, customer, false);
    }
    if (thread) {
      pushThreadMessage(thread, me.role === "driver" ? "staff" : "customer", me, "Start requested for " + booking.ref + ". Waiting for the desk to approve.");
      thread.unreadStaff = true;
      saveThread(thread);
    }
    booking._statusPush = apiPush;
    return booking;
  }

  function requestVehicleReturn(bookingId, notes, csrf) {
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = partyForBooking(booking);
    if (me.role === "customer" && booking.userId !== me.id) {
      throw new Error("You can only return your own vehicle.");
    }
    if (booking.status !== "ongoing") {
      throw new Error("The trip has to be ongoing before the vehicle can be returned.");
    }
    var extra = NS.security.sanitizeText(notes || "", 240);
    if (extra) booking.returnNotes = extra;
    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
    saveBookings(list);
    return setBookingStatus(bookingId, "return_requested", csrf);
  }

  function startTrip(bookingId, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = partyForBooking(booking);
    var assigned = currentDriver();
    var chauffeur = booking.driveMode === "chauffeur";
    if (chauffeur) {
      if (!(me.role === "driver" && assigned && booking.driverDetailsId === assigned.id)) {
        throw new Error("Only the assigned driver can start a chauffeur trip.");
      }
    } else if (!(me.role === "customer" && booking.userId === me.id)) {
      throw new Error("Only the renter can start a self-drive trip.");
    }
    if (booking.status !== "confirmed") throw new Error("This trip is not ready to start.");
    if (booking.paymentStatus !== "paid") throw new Error("The trip can start once the booking is paid.");
    var now = new Date().toISOString();
    booking.status = "ongoing";
    booking.startRequestedAt = now;
    booking.startedAt = now;
    booking.updatedAt = now;
    persistBooking(booking);
    var apiPush = pushBookingStatusToApi(booking);
    audit("booking-start", me.id, booking.ref);
    var thread = threads().filter(function (t) { return t.bookingId === booking.id; })[0];
    if (!thread) {
      var customer = NS.auth.userById(booking.userId) || me;
      thread = openReturnThread(booking, customer, false);
    }
    if (thread) {
      pushThreadMessage(thread, "staff", me, "Trip " + booking.ref + " has started.");
      thread.unreadStaff = true;
      saveThread(thread);
    }
    booking._statusPush = apiPush;
    return booking;
  }

  function acceptVehicleReturn(bookingId, csrf, extras) {
    requireStaff();
    extras = extras || {};
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    if (booking.status !== "return_requested") {
      throw new Error("This booking is not waiting for a return.");
    }
    var fuelBack = NS.security.sanitizeText(extras.fuelUponReturn || booking.fuelUponReturn || "Full", 20);
    booking.fuelUponReturn = fuelBack;
    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
    saveBookings(list);
    return setBookingStatus(bookingId, "completed", csrf);
  }

  function pendingReturns() {
    if (!NS.auth.hasRole("staff")) throw new Error("Staff access required.");
    return bookings()
      .filter(function (b) {
        return b.status === "return_requested";
      })
      .slice()
      .sort(function (a, b) {
        return String(b.returnRequestedAt || b.updatedAt || "").localeCompare(
          String(a.returnRequestedAt || a.updatedAt || "")
        );
      });
  }

  function getRatingForBooking(bookingId) {
    var list = ratings();
    for (var i = 0; i < list.length; i++) {
      if (list[i].bookingId === bookingId) return list[i];
    }
    return null;
  }

  function ratingsForVehicle(vehicleId) {
    return ratings()
      .filter(function (r) {
        return r.vehicleId === vehicleId;
      })
      .slice()
      .sort(function (a, b) {
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      });
  }

  function vehicleRatingSummary(vehicleId) {
    var list = ratingsForVehicle(vehicleId);
    if (!list.length) return { average: 0, count: 0 };
    var sum = 0;
    for (var i = 0; i < list.length; i++) sum += list[i].stars;
    return {
      average: Math.round((sum / list.length) * 10) / 10,
      count: list.length
    };
  }

  function rateBooking(bookingId, stars, comment, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = assertBookingAccess(booking);
    if (me.role !== "customer" || booking.userId !== me.id) {
      throw new Error("Only the renter can rate this car.");
    }
    if (booking.status !== "completed") {
      throw new Error("Rate the car after the trip is completed.");
    }
    if (getRatingForBooking(booking.id)) {
      throw new Error("You already rated this trip.");
    }
    var score = parseInt(stars, 10);
    if (!(score >= 1 && score <= 5)) throw new Error("Choose a rating from 1 to 5 stars.");
    var note = NS.security.sanitizeText(comment || "", 280);
    var rating = {
      id: "rate_" + NS.security.randomHex(6),
      bookingId: booking.id,
      bookingRef: booking.ref,
      vehicleId: booking.vehicleId,
      userId: me.id,
      userName: NS.security.sanitizeText(
        ((me.firstName || "") + " " + (me.lastName || "")).trim() || "Customer",
        60
      ),
      stars: score,
      comment: note,
      createdAt: new Date().toISOString()
    };
    var list = ratings();
    list.unshift(rating);
    saveRatings(list);
    booking.rating = {
      stars: rating.stars,
      comment: rating.comment,
      at: rating.createdAt
    };
    booking.updatedAt = new Date().toISOString();
    var all = bookings();
    for (var i = 0; i < all.length; i++) if (all[i].id === booking.id) all[i] = booking;
    saveBookings(all);
    audit("vehicle-rating", me.id, booking.ref + " · " + score + " stars");
    return rating;
  }

  function myBookings() {
    var me = NS.auth.current();
    if (!me) return [];
    return fifoOrder().filter(function (b) {
      return b.userId === me.id;
    });
  }

  function allBookings() {
    requireStaff();
    return fifoOrder();
  }

  function sanitizeVehicleImage(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return "";
    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(raw)) {
      if (raw.length > 900000) throw new Error("Vehicle photo is too large. Choose a smaller photo.");
      return raw;
    }
    var path = NS.security.sanitizeText(raw, 300);
    if (/^https:\/\//i.test(path) || /^\.?\.?\/?shared\/img\//i.test(path) || path.charAt(0) === "/") {
      return path;
    }
    throw new Error("Use a JPG, PNG, or WebP photo.");
  }

  function saveVehicle(payload, csrf) {
    NS.security.assertCsrf(csrf);
    requireStaff();
    var me = NS.auth.current();
    var item = {
      id: payload.id || "veh_" + NS.security.randomHex(6),
      name: NS.security.sanitizeText(payload.name, 60),
      brand: NS.security.sanitizeText(payload.brand, 30),
      model: NS.security.sanitizeText(payload.model, 30),
      year: parseInt(payload.year, 10) || new Date().getFullYear(),
      type: NS.security.sanitizeText(payload.type, 20),
      transmission: NS.security.sanitizeText(payload.transmission, 12),
      fuel: NS.security.sanitizeText(payload.fuel, 12),
      seats: parseInt(payload.seats, 10) || 5,
      luggage: parseInt(payload.luggage, 10) || 2,
      mileage: Math.max(0, parseInt(payload.mileage, 10) || 0),
      yearPurchased: parseInt(payload.yearPurchased, 10) || parseInt(payload.year, 10) || new Date().getFullYear(),
      dailyRate: Math.max(0, parseInt(payload.dailyRate, 10) || 0),
      plate: NS.security.sanitizeText(payload.plate, 12).toUpperCase(),
      image: sanitizeVehicleImage(payload.image),
      description: NS.security.sanitizeText(payload.description, 400),
      features: (payload.features || [])
        .map(function (f) {
          return NS.security.sanitizeText(f, 40);
        })
        .filter(Boolean),
      status: payload.status === "maintenance" ? "maintenance" : "available"
    };
    if (!item.name || !item.brand) throw new Error("Vehicle name and brand are required.");
    if (item.dailyRate < 500) throw new Error("Daily rate must be at least ₱500.");
    if (!NS.validation.plate(item.plate)) throw new Error("Enter a valid plate number.");
    var list = vehicles();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === item.id) {
        if (list[i].apiId != null) item.apiId = list[i].apiId;
        list[i] = item;
        found = true;
      } else if (list[i].plate === item.plate) {
        throw new Error("That plate number is already in the fleet.");
      }
    }
    if (!found) list.push(item);
    saveVehicles(list);
    pushToApi("vehicles", "vehicles", item, {
      name: item.name,
      plate_number: item.plate,
      mileage: item.mileage,
      brand: item.brand,
      model: item.model,
      type: item.type,
      transmission: item.transmission,
      fuel: item.fuel,
      capacity: item.seats,
      luggage: item.luggage,
      daily_rate: item.dailyRate,
      year_model: item.year,
      year_purchased: item.yearPurchased,
      /* Uploaded photos stay local; the API only keeps short path/URL values. */
      image: /^data:image\//i.test(item.image || "") ? null : item.image || null,
      description: item.description || null,
      status: item.status,
      features: item.features || []
    }, "vehicle_id");
    audit("vehicle-save", me.id, item.name);
    return item;
  }

  function removeVehicle(id, csrf) {
    NS.security.assertCsrf(csrf);
    requireAdmin();
    var busy = bookings().some(function (b) {
      return b.vehicleId === id && ACTIVE_BOOKING[b.status];
    });
    if (busy) throw new Error("Cannot remove a vehicle with active bookings.");
    var removed = getVehicle(id);
    if (removed) removeFromApi("vehicles", removed.apiId);
    saveVehicles(
      vehicles().filter(function (v) {
        return v.id !== id;
      })
    );
    audit("vehicle-remove", NS.auth.current().id, id);
  }

  function applyReleasedBookingStatus(booking, next, me) {
    var previous = booking.status;
    booking.status = next;
    booking.updatedAt = new Date().toISOString();
    if (next === "completed") {
      booking.returnedAt = booking.returnedAt || new Date().toISOString();
      booking.returnedBy = me.id;
    }
    pushBookingStatusToApi(booking);
    audit(
      "vehicle-release",
      me.id,
      (getVehicle(booking.vehicleId) || {}).plate +
        " · " +
        booking.ref +
        " · " +
        previous +
        " → " +
        next
    );
  }

  /* Staff/admin desk: free a currently rented car so Save vehicle can mark it Available. */
  function releaseVehicleToAvailable(vehicleId, csrf) {
    NS.security.assertCsrf(csrf);
    requireStaff();
    if (!vehicleId) throw new Error("Choose a vehicle first.");
    var vehicle = getVehicle(vehicleId);
    if (!vehicle) throw new Error("Vehicle not found.");
    var me = NS.auth.current();
    var list = bookings();
    var released = 0;
    for (var i = 0; i < list.length; i++) {
      var booking = list[i];
      if (booking.vehicleId !== vehicleId || !ACTIVE_BOOKING[booking.status]) continue;
      /* Follow the allowed booking steps so the API accepts the update. */
      if (booking.status === "pending") {
        applyReleasedBookingStatus(booking, "rejected", me);
      } else if (booking.status === "confirmed") {
        applyReleasedBookingStatus(booking, "return_requested", me);
        applyReleasedBookingStatus(booking, "completed", me);
      } else if (booking.status === "ongoing") {
        applyReleasedBookingStatus(booking, "completed", me);
      } else if (booking.status === "return_requested") {
        applyReleasedBookingStatus(booking, "completed", me);
      }
      released += 1;
    }
    if (released) saveBookings(list);
    if (vehicle.status !== "available") {
      vehicle.status = "available";
      var vs = vehicles();
      for (var v = 0; v < vs.length; v++) if (vs[v].id === vehicle.id) vs[v] = vehicle;
      saveVehicles(vs);
      pushToApi(
        "vehicles",
        "vehicles",
        vehicle,
        {
          name: vehicle.name,
          plate_number: vehicle.plate,
          mileage: vehicle.mileage,
          brand: vehicle.brand,
          model: vehicle.model,
          type: vehicle.type,
          transmission: vehicle.transmission,
          fuel: vehicle.fuel,
          capacity: vehicle.seats,
          luggage: vehicle.luggage,
          daily_rate: vehicle.dailyRate,
          year_model: vehicle.year,
          year_purchased: vehicle.yearPurchased,
          image: /^data:image\//i.test(vehicle.image || "") ? null : vehicle.image || null,
          description: vehicle.description || null,
          status: "available",
          features: vehicle.features || []
        },
        "vehicle_id"
      );
    }
    return released;
  }

  function report() {
    requireStaff();
    var list = bookings();
    var paid = list.filter(function (b) {
      return b.paymentStatus === "paid" && b.status !== "rejected" && b.status !== "cancelled";
    });
    var revenue = 0;
    var byType = {};
    var byStatus = {};
    for (var i = 0; i < paid.length; i++) revenue += paid[i].total;
    for (var j = 0; j < list.length; j++) {
      byStatus[list[j].status] = (byStatus[list[j].status] || 0) + 1;
      var v = getVehicle(list[j].vehicleId);
      var t = v ? v.type : "Other";
      byType[t] = (byType[t] || 0) + (list[j].paymentStatus === "paid" ? list[j].total : 0);
    }
    var repair = fleetRepairStats();
    return {
      bookings: list.length,
      vehicles: vehicles().length,
      customers: NS.auth.countRole("customer"),
      drivers: drivers().filter(function (d) {
        return d.status === "active";
      }).length,
      openMaintenance: maintenances().filter(function (m) {
        return !m.finished;
      }).length,
      repairPercent: repair.percent,
      repairCount: repair.repair,
      revenue: revenue,
      byStatus: byStatus,
      byType: byType
    };
  }

  function fleetRepairStats() {
    var list = vehicles();
    var total = list.length;
    var repair = 0;
    var sample = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].status === "maintenance") {
        repair++;
        if (!sample) sample = list[i];
      }
    }
    if (!sample && list.length) {
      for (var j = 0; j < list.length; j++) {
        if (list[j].image) {
          sample = list[j];
          break;
        }
      }
      if (!sample) sample = list[0];
    }
    return {
      total: total,
      repair: repair,
      percent: total ? Math.round((repair / total) * 100) : 0,
      sample: sample
        ? {
            id: sample.id,
            name: sample.name,
            plate: sample.plate,
            image: sample.image || "",
            status: sample.status
          }
        : null
    };
  }

  function activeDrivers() {
    return drivers()
      .filter(function (d) {
        return d.status === "active";
      })
      .slice()
      .sort(function (a, b) {
        return String(a.fullName).localeCompare(String(b.fullName));
      });
  }

  /* A driver stays occupied until the booking is completed, cancelled, or rejected. */
  function driverIsBusy(driverId, exceptBookingId) {
    if (!driverId) return false;
    return bookings().some(function (b) {
      if (exceptBookingId && b.id === exceptBookingId) return false;
      return b.driverDetailsId === driverId && ACTIVE_BOOKING[b.status];
    });
  }

  function availableDrivers(exceptBookingId) {
    return activeDrivers().filter(function (d) {
      return !driverIsBusy(d.id, exceptBookingId);
    });
  }

  function userRecordByLocalId(userId) {
    if (!userId) return null;
    var list = NS.store.get("users", []);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === userId) return list[i];
    }
    return null;
  }

  function driverLinkedToUser(userId, exceptDriverId) {
    if (!userId) return null;
    var list = drivers();
    for (var i = 0; i < list.length; i++) {
      if (list[i].userId === userId && list[i].id !== exceptDriverId) return list[i];
    }
    return null;
  }

  function splitDriverFullName(fullName) {
    var cleaned = NS.security.sanitizeText(fullName || "", 80).trim().replace(/\s+/g, " ");
    if (!cleaned) return { firstName: "", lastName: "" };
    var parts = cleaned.split(" ");
    if (parts.length === 1) return { firstName: parts[0], lastName: "-" };
    return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
  }

  function adoptProvisionedUser(row, avatar) {
    if (!row || row.user_id == null) return null;
    var list = NS.store.get("users", []);
    var mapped = Object.assign(apiUser(row, null), {
      id: "usr_api_" + row.user_id,
      apiId: row.user_id,
      avatar: avatar || row.avatar || ""
    });
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].apiId === row.user_id || list[i].id === mapped.id) {
        list[i] = Object.assign({}, list[i], mapped);
        found = true;
        break;
      }
    }
    if (!found) list.push(mapped);
    NS.store.set("users", list);
    return mapped;
  }

  function adoptProvisionedDriver(row, userId) {
    if (!row || row.driver_id == null) return null;
    var item = {
      id: "drv_api_" + row.driver_id,
      apiId: row.driver_id,
      fullName: row.full_name,
      driverLicense: row.driver_license,
      typeDriverLicense: row.type_driver_license || "Professional",
      licenseExpiry: apiDay(row.license_expiry),
      status: String(row.status || "").toLowerCase() === "active" ? "active" : "inactive",
      dutyStatus: row.duty_status === "on_call" ? "on_call" : "regular",
      phone: row.phone || "",
      userId: userId || null,
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    var list = drivers();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].apiId === row.driver_id || list[i].id === item.id) {
        list[i] = Object.assign({}, list[i], item);
        found = true;
        break;
      }
    }
    if (!found) list.push(item);
    saveDrivers(list);
    return item;
  }

  /**
   * Staff creates a brand-new driver login (email + password) and roster row together.
   * Returns { driver, user, email, password } so the desk can copy credentials once.
   */
  function createDriverAccount(payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    requireStaff();
    if (!NS.api || !NS.api.post) return Promise.reject(new Error("API is unavailable."));

    var fullName = NS.security.sanitizeText(payload.fullName || "", 80);
    var email = NS.security.sanitizeEmail(payload.email || "");
    var phone = NS.validation.canonicalPhone(payload.phone || "");
    var password = String(payload.password || "");
    var driverLicense = NS.security.sanitizeText(payload.driverLicense || "", 30).toUpperCase();
    var typeDriverLicense = NS.security.sanitizeText(payload.typeDriverLicense || "Professional", 30);
    var licenseExpiry = NS.security.sanitizeText(payload.licenseExpiry || "", 10);
    var status = payload.status === "inactive" ? "inactive" : "active";
    var dutyStatus = payload.dutyStatus === "on_call" ? "on_call" : "regular";
    var avatar = typeof payload.avatar === "string" ? payload.avatar.trim() : "";
    var names = splitDriverFullName(fullName);

    if (!fullName) return Promise.reject(new Error("Driver full name is required."));
    if (!names.firstName || !names.lastName) return Promise.reject(new Error("Driver full name is required."));
    if (!NS.validation.email(email)) return Promise.reject(new Error("Enter a valid email address."));
    if (!phone) return Promise.reject(new Error("Use a Philippine mobile number (09XXXXXXXXX)."));
    if (!driverLicense) return Promise.reject(new Error("Driver license is required."));
    if (!NS.validation.futureDate(licenseExpiry)) return Promise.reject(new Error("License expiry must be in the future."));
    var pwIssues = NS.security.passwordIssues(password, email);
    if (pwIssues.length) return Promise.reject(new Error("Password needs: " + pwIssues.join(" ")));
    if (avatar && !/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(avatar) && !/^https:\/\//i.test(avatar)) {
      return Promise.reject(new Error("Use a JPG, PNG, or WebP photo."));
    }

    var body = {
      email: email,
      password: password,
      first_name: names.firstName,
      last_name: names.lastName,
      phone: phone,
      full_name: fullName,
      driver_license: driverLicense,
      type_driver_license: typeDriverLicense,
      license_expiry: licenseExpiry,
      status: status,
      duty_status: dutyStatus
    };
    if (avatar) body.avatar = avatar;

    function apiFail(err) {
      var errors = err && err.data && err.data.errors;
      if (errors) {
        var parts = [];
        Object.keys(errors).forEach(function (k) {
          [].concat(errors[k] || []).forEach(function (m) {
            if (parts.indexOf(m) === -1) parts.push(m);
          });
        });
        if (parts.length) return new Error(parts.join(" "));
      }
      return new Error((err && err.message) || "Could not create the driver account.");
    }

    return Promise.all([
      NS.auth.ensureEmailFree(email, null),
      NS.auth.ensurePhoneFree(phone, null)
    ])
      .then(function () {
        return NS.api.post("/drivers/provision", body);
      })
      .then(function (res) {
        var user = adoptProvisionedUser(res && res.user, avatar);
        var driver = adoptProvisionedDriver(res && res.driver, user && user.id);
        if (!driver) throw new Error("Driver was created on the server but could not be loaded here. Sync and refresh.");
        audit("driver-provision", NS.auth.current().id, email);
        return { driver: driver, user: user, email: email, password: password };
      })
      .catch(function (err) {
        if (err && err.message && !(err.data || err.status)) throw err;
        throw apiFail(err);
      });
  }

  function saveDriver(payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    requireStaff();
    var item = {
      id: payload.id || "drv_" + NS.security.randomHex(6),
      fullName: NS.security.sanitizeText(payload.fullName, 80),
      driverLicense: NS.security.sanitizeText(payload.driverLicense, 30).toUpperCase(),
      typeDriverLicense: NS.security.sanitizeText(payload.typeDriverLicense || "Professional", 30),
      licenseExpiry: NS.security.sanitizeText(payload.licenseExpiry, 10),
      status: payload.status === "inactive" ? "inactive" : "active",
      dutyStatus: payload.dutyStatus === "on_call" ? "on_call" : "regular",
      phone: NS.security.sanitizeText(payload.phone || "", 15),
      updatedAt: new Date().toISOString()
    };
    if (!item.fullName) throw new Error("Driver full name is required.");
    if (!item.driverLicense) throw new Error("Driver license is required.");
    if (!NS.validation.futureDate(item.licenseExpiry)) throw new Error("License expiry must be in the future.");
    if (payload.userId) item.userId = payload.userId;
    var list = drivers();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === item.id) {
        if (!item.userId && list[i].userId) item.userId = list[i].userId;
        if (list[i].createdAt) item.createdAt = list[i].createdAt;
        if (list[i].apiId != null) item.apiId = list[i].apiId;
        list[i] = item;
        found = true;
      }
    }
    if (!found && !item.userId) {
      throw new Error("Use Save driver with email and a generated password to create a new driver account.");
    }
    if (item.userId) {
      var taken = driverLinkedToUser(item.userId, found ? item.id : "");
      if (taken) throw new Error("That account is already on the driver roster.");
    }
    if (!found) {
      item.createdAt = new Date().toISOString();
      list.push(item);
    }

    function mirrorToApi() {
      saveDrivers(list);
      var body = {
        full_name: item.fullName,
        driver_license: item.driverLicense,
        type_driver_license: item.typeDriverLicense,
        license_expiry: item.licenseExpiry,
        phone: item.phone || null,
        status: item.status === "active" ? "active" : "inactive",
        duty_status: item.dutyStatus === "on_call" ? "on_call" : "regular"
      };
      var account = userRecordByLocalId(item.userId);
      if (account && account.apiId != null) body.user_id = account.apiId;
      return pushToApi("drivers", "drivers", item, body, "driver_id").then(function () {
        audit("driver-save", NS.auth.current().id, item.fullName);
        return item;
      });
    }

    if (item.userId && (!found || payload.userId)) {
      var linked = userRecordByLocalId(item.userId);
      if (linked && linked.role !== "driver") {
        return NS.auth.promoteUserToDriver(item.userId, csrf).then(mirrorToApi);
      }
    }
    return mirrorToApi();
  }

  function removeDriver(id, csrf) {
    NS.security.assertCsrf(csrf);
    requireAdmin();
    var busy = bookings().some(function (b) {
      return b.driverDetailsId === id && ACTIVE_BOOKING[b.status];
    });
    if (busy) throw new Error("Cannot remove a driver assigned to an active booking.");
    var removed = getDriver(id);
    if (removed) removeFromApi("driverDetails", removed.apiId);
    saveDrivers(
      drivers().filter(function (d) {
        return d.id !== id;
      })
    );
    audit("driver-remove", NS.auth.current().id, id);
  }

  /* -------- Driver self-service (view assigned trips, update trip/fuel) -------- */

  var DRIVER_FUEL_LEVELS = ["Full", "3/4", "1/2", "1/4", "Reserve", "Empty"];

  function currentDriver() {
    var me = NS.auth.current();
    if (!me || me.role !== "driver") return null;
    var list = drivers();
    for (var i = 0; i < list.length; i++) {
      if (list[i].userId === me.id || (me.driverId && list[i].id === me.driverId)) {
        return list[i];
      }
    }
    return null;
  }

  function requireDriver() {
    var d = currentDriver();
    if (!d) throw new Error("No driver profile is linked to this account.");
    return d;
  }

  function driverTrips() {
    var d = requireDriver();
    return bookings()
      .filter(function (b) {
        return b.driverDetailsId === d.id;
      })
      .slice()
      .sort(function (a, b) {
        var ra = { confirmed: 0, ongoing: 1, return_requested: 2, completed: 3 };
        var da = ra[a.status] == null ? 4 : ra[a.status];
        var db = ra[b.status] == null ? 4 : ra[b.status];
        if (da !== db) return da - db;
        return String(a.startDate || "").localeCompare(String(b.startDate || ""));
      });
  }

  function driverGetTrip(bookingId) {
    var d = requireDriver();
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Trip not found.");
    if (booking.driverDetailsId !== d.id) {
      throw new Error("This trip is not assigned to you.");
    }
    return booking;
  }

  function persistBooking(booking) {
    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
    saveBookings(list);
  }

  function driverSetTripStatus(bookingId, next, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    var me = NS.auth.current();
    var booking = driverGetTrip(bookingId);
    next = NS.security.sanitizeText(next, 20);
    var allowed = {};
    if ((allowed[booking.status] || []).indexOf(next) === -1) {
      throw new Error(
        next === "ongoing"
          ? "Request the start and wait for the desk to approve it."
          : "Request the return and wait for the desk to approve it. The trip completes after that approval."
      );
    }
    if (next === "ongoing" && booking.paymentStatus !== "paid") {
      throw new Error("Trip can start once the booking is paid.");
    }
    booking.status = next;
    booking.updatedAt = new Date().toISOString();
    if (next === "ongoing") {
      booking.startedAt = new Date().toISOString();
      booking.startedBy = me.id;
    }
    if (next === "completed") {
      booking.returnedAt = new Date().toISOString();
      booking.returnedBy = me.id;
    }
    persistBooking(booking);
    pushBookingStatusToApi(booking);
    audit("driver-trip", me.id, booking.ref + " → " + next);

    var thread = threads().filter(function (t) {
      return t.bookingId === booking.id;
    })[0];
    if (!thread) {
      var customer = NS.auth.userById(booking.userId) || me;
      thread = notifyStaffOfBooking(booking, customer);
    }
    if (thread) {
      var note =
        next === "ongoing"
          ? "Driver started trip " + booking.ref + "."
          : "Driver ended trip " + booking.ref + ". Vehicle returned.";
      pushThreadMessage(thread, "staff", me, note);
      thread.unreadStaff = true;
      saveThread(thread);
    }
    return booking;
  }

  function driverUpdateFuel(bookingId, level, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    var me = NS.auth.current();
    var booking = driverGetTrip(bookingId);
    if (booking.status !== "confirmed" && booking.status !== "ongoing") {
      throw new Error("Fuel can only be updated on active trips.");
    }
    var fuel = NS.security.sanitizeText(level || "", 20);
    if (!fuel) throw new Error("Choose a fuel level.");
    if (booking.status === "confirmed") booking.fuelBeforeRent = fuel;
    else booking.fuelUponReturn = fuel;
    booking.updatedAt = new Date().toISOString();
    persistBooking(booking);
    if (booking.apiId != null && NS.api) {
      var fuelBody = booking.status === "confirmed"
        ? { fuel_before_rent: fuel }
        : { fuel_upon_return: fuel };
      NS.api.bookings.update(booking.apiId, fuelBody).catch(warnApiFailure);
    }
    audit("driver-fuel", me.id, booking.ref + " fuel " + fuel);
    return booking;
  }

  function saveVehicleReg(payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    requireStaff();
    var vehicle = getVehicle(payload.vehicleId);
    if (!vehicle) throw new Error("Vehicle not found.");
    var item = {
      id: payload.id || "reg_" + NS.security.randomHex(6),
      vehicleId: vehicle.id,
      plateNumber: vehicle.plate,
      vehicleName: vehicle.name || vehicle.plate || "",
      renewalScheduledDay: NS.security.sanitizeText(payload.renewalScheduledDay || "", 10),
      nextRegRenewal: NS.security.sanitizeText(payload.nextRegRenewal || "", 10),
      updatedAt: new Date().toISOString()
    };
    if (!item.nextRegRenewal) throw new Error("Next registration renewal date is required.");
    var list = vehicleRegs();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === item.id || list[i].vehicleId === item.vehicleId) {
        item.id = list[i].id;
        if (list[i].apiId != null) item.apiId = list[i].apiId;
        list[i] = item;
        found = true;
      }
    }
    if (!found) list.push(item);
    saveVehicleRegs(list);
    if (vehicle.apiId != null) {
      /* Backend wants renewal_scheduled_day as a day-of-month integer (1-31). */
      var dayNum = parseInt(item.renewalScheduledDay, 10);
      if (!(dayNum >= 1 && dayNum <= 31)) {
        var m = /^\d{4}-\d{2}-(\d{2})$/.exec(item.renewalScheduledDay || "");
        dayNum = m ? parseInt(m[1], 10) : null;
      }
      pushToApi("vehicleRegistrations", "vehicleRegs", item, {
        vehicle_id: vehicle.apiId,
        plate_number: item.plateNumber,
        renewal_scheduled_day: dayNum || null,
        next_reg_renewal: item.nextRegRenewal
      }, "registration_id");
    }
    audit("vehicle-reg", NS.auth.current().id, vehicle.plate);
    return item;
  }

  function saveMaintenance(payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    requireStaff();
    var vehicle = getVehicle(payload.vehicleId);
    if (!vehicle) throw new Error("Vehicle not found.");
    var item = {
      id: payload.id || "mnt_" + NS.security.randomHex(6),
      vehicleId: vehicle.id,
      vehicleName: vehicle.name || vehicle.plate || "",
      maintenanceType: NS.security.sanitizeText(payload.maintenanceType, 60),
      scheduledDate: NS.security.sanitizeText(payload.scheduledDate, 10),
      performedAt: NS.security.sanitizeText(payload.performedAt || "", 10),
      finished: !!payload.finished,
      notes: NS.security.sanitizeText(payload.notes || "", 200),
      updatedAt: new Date().toISOString()
    };
    if (!item.maintenanceType) throw new Error("Maintenance type is required.");
    if (!item.scheduledDate) throw new Error("Scheduled date is required.");
    var list = maintenances();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === item.id) {
        if (list[i].apiId != null) item.apiId = list[i].apiId;
        if (list[i].createdAt) item.createdAt = list[i].createdAt;
        list[i] = item;
        found = true;
      }
    }
    if (!found) {
      item.createdAt = new Date().toISOString();
      list.unshift(item);
    }
    saveMaintenances(list);
    if (vehicle.apiId != null) {
      pushToApi("maintenances", "maintenances", item, {
        vehicle_id: vehicle.apiId,
        maintenance_type: item.maintenanceType,
        scheduled_date: item.scheduledDate,
        performed_at: item.performedAt || null,
        finished: !!item.finished,
        notes: item.notes || null
      }, "maintenance_id");
    }
    if (item.finished) {
      /* keep vehicle available unless still open jobs */
      var open = list.some(function (m) {
        return m.vehicleId === vehicle.id && !m.finished;
      });
      if (!open && vehicle.status === "maintenance") {
        vehicle.status = "available";
        var vs = vehicles();
        for (var v = 0; v < vs.length; v++) if (vs[v].id === vehicle.id) vs[v] = vehicle;
        saveVehicles(vs);
      }
    } else if (vehicle.status === "available") {
      vehicle.status = "maintenance";
      var vs2 = vehicles();
      for (var w = 0; w < vs2.length; w++) if (vs2[w].id === vehicle.id) vs2[w] = vehicle;
      saveVehicles(vs2);
    }
    audit("maintenance", NS.auth.current().id, vehicle.plate + " · " + item.maintenanceType);
    return item;
  }

  function saveFuelRecord(payload, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (e) {
      NS.security.issueCsrf();
    }
    requireStaff();
    var vehicle = getVehicle(payload.vehicleId);
    if (!vehicle) throw new Error("Vehicle not found.");
    var item = {
      id: payload.id || "fuel_" + NS.security.randomHex(6),
      vehicleId: vehicle.id,
      vehicleName: vehicle.name || vehicle.plate || "",
      fuelType: NS.security.sanitizeText(payload.fuelType || vehicle.fuel || "Gasoline", 20),
      recordedAt: new Date().toISOString(),
      notes: NS.security.sanitizeText(payload.notes || "", 120)
    };
    var list = fuelRecords();
    list.unshift(item);
    saveFuelRecords(list.slice(0, 200));
    if (vehicle.apiId != null) {
      pushToApi("fuelRecords", "fuelRecords", item, {
        vehicle_id: vehicle.apiId,
        fuel_type: item.fuelType,
        notes: item.notes || null,
        recorded_at: new Date().toISOString()
      }, "fuel_record_id");
    }
    vehicle.fuel = item.fuelType;
    var vs = vehicles();
    for (var i = 0; i < vs.length; i++) if (vs[i].id === vehicle.id) vs[i] = vehicle;
    saveVehicles(vs);
    audit("fuel-record", NS.auth.current().id, vehicle.plate + " · " + item.fuelType);
    return item;
  }

  function allPayments() {
    requireStaff();
    return payments()
      .slice()
      .sort(function (a, b) {
        return String(b.paymentDate || "").localeCompare(String(a.paymentDate || ""));
      });
  }

  var PAYMENT_STATUSES = ["paid", "pending", "failed", "refunded"];
  var PAYMENT_BRANDS = { cash: ["Cash"], cashless: ["Instapay", "GCash", "Maya", "GrabPay"], card: ["Visa", "Mastercard", "JCB", "AmEx"] };

  function writeBooking(booking) {
    var list = bookings();
    for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
    saveBookings(list);
  }

  /* Booking is "paid" while at least one of its payment records is paid. */
  function refreshBookingPaymentStatus(booking, allowDowngrade) {
    var paid = payments().some(function (p) {
      return p.bookingId === booking.id && p.paymentStatus === "paid";
    });
    var next = paid ? "paid" : "unpaid";
    if (booking.paymentStatus === next || (next === "unpaid" && !allowDowngrade)) return;
    booking.paymentStatus = next;
    booking.updatedAt = new Date().toISOString();
    writeBooking(booking);
    if (booking.apiId != null && NS.api) {
      NS.api.bookings.update(booking.apiId, { payment_status: next }).catch(warnApiFailure);
    }
  }

  /* Desk staff record a payment taken at the counter, by phone, or by card terminal. */
  function recordPayment(payload, csrf) {
    NS.security.assertCsrf(csrf);
    requireStaff();
    var me = NS.auth.current();
    var booking = getBooking(payload.bookingId);
    if (!booking) throw new Error("Choose a booking.");
    if (booking.status === "cancelled" || booking.status === "rejected") {
      throw new Error("Cancelled or rejected bookings cannot take payments.");
    }
    var method = PAYMENT_BRANDS[payload.method] ? payload.method : "";
    if (!method) throw new Error("Choose a payment method.");
    var brand = method === "cash" ? "Cash" : NS.security.sanitizeText(payload.brand, 20);
    if (PAYMENT_BRANDS[method].indexOf(brand) === -1) throw new Error("Choose the " + (method === "card" ? "card brand" : "wallet") + ".");
    var amount = Math.round(Number(payload.amount) * 100) / 100;
    if (!(amount > 0)) throw new Error("Enter an amount greater than zero.");
    if (amount > 99999999.99) throw new Error("Amount is too large.");
    var status = PAYMENT_STATUSES.indexOf(payload.status) !== -1 ? payload.status : "paid";
    var last4 = String(payload.last4 || "").replace(/\D/g, "");
    if (last4 && last4.length !== 4) throw new Error("Account or card digits must be exactly 4 numbers.");
    if (method !== "cash" && !last4) throw new Error("Enter the last 4 digits of the card or wallet number.");
    var reference = NS.security.sanitizeText(payload.referenceNumber, 40) ||
      "PAY-" + localISODate(new Date()).replace(/-/g, "") + "-" + NS.security.randomHex(4).toUpperCase();
    var duplicate = payments().some(function (p) {
      return String(p.referenceNumber).toUpperCase() === reference.toUpperCase();
    });
    if (duplicate) throw new Error("That reference number is already recorded.");
    var paidAt = payload.paymentDate ? new Date(payload.paymentDate + "T12:00:00").toISOString() : new Date().toISOString();

    var row = {
      id: "pay_" + NS.security.randomHex(6),
      bookingId: booking.id,
      bookingRef: booking.ref,
      amount: amount,
      paymentMethod: method,
      referenceNumber: reference,
      paymentDate: paidAt,
      paymentStatus: status,
      brand: brand,
      last4: last4,
      holder: NS.security.sanitizeText(payload.holder, 80),
      recordedBy: me.id,
      createdAt: new Date().toISOString()
    };
    var pays = payments();
    pays.unshift(row);
    savePayments(pays);

    if (status === "paid") {
      booking.payment = {
        method: method,
        brand: brand,
        last4: last4 || (method === "cash" ? "CASH" : ""),
        holder: row.holder,
        authCode: reference,
        amount: amount,
        paidAt: paidAt,
        awaitingDesk: false
      };
      booking.paymentMethod = method;
      writeBooking(booking);
    }
    refreshBookingPaymentStatus(booking);

    if (booking.apiId != null) {
      pushToApi("payments", "payments", row, {
        booking_id: booking.apiId,
        amount: amount,
        payment_method: method,
        brand: brand,
        account_last4: last4 || null,
        holder: row.holder || null,
        reference_number: reference,
        payment_date: paidAt,
        payment_status: status
      }, "payment_id");
      if (status === "paid" && NS.api) {
        NS.api.bookings.update(booking.apiId, { payment_method: method }).catch(function () {});
      }
    }
    audit("payment-record", me.id, booking.ref + " " + method + " " + brand + " ₱" + amount + " · " + status);
    return row;
  }

  function setPaymentStatus(paymentId, status, csrf) {
    NS.security.assertCsrf(csrf);
    requireStaff();
    if (PAYMENT_STATUSES.indexOf(status) === -1) throw new Error("Choose a valid payment status.");
    var pays = payments();
    var row = null;
    for (var i = 0; i < pays.length; i++) {
      if (pays[i].id === paymentId) {
        pays[i].paymentStatus = status;
        row = pays[i];
      }
    }
    if (!row) throw new Error("Payment not found.");
    savePayments(pays);
    if (row.apiId != null && NS.api) {
      NS.api.payments.update(row.apiId, { payment_status: status }).catch(warnApiFailure);
    }
    var booking = getBooking(row.bookingId);
    if (booking) refreshBookingPaymentStatus(booking, true);
    audit("payment-status", NS.auth.current().id, (row.bookingRef || row.bookingId) + " " + row.referenceNumber + " → " + status);
    return row;
  }

  function regsForVehicle(vehicleId) {
    return vehicleRegs().filter(function (r) {
      return r.vehicleId === vehicleId;
    });
  }

  function maintenanceForVehicle(vehicleId) {
    return maintenances().filter(function (m) {
      return m.vehicleId === vehicleId;
    });
  }

  function telemetryForVehicle(vehicleId) {
    requireStaff();
    return vehicleTelemetry()[vehicleId] || null;
  }

  function predictionForVehicle(vehicleId) {
    requireStaff();
    return maintenancePredictions()[vehicleId] || null;
  }

  function saveMaintenancePrediction(vehicleId, telemetry, prediction, csrf) {
    NS.security.assertCsrf(csrf);
    requireStaff();
    var vehicle = getVehicle(vehicleId);
    if (!vehicle) throw new Error("Vehicle not found.");

    var cleanTelemetry = {};
    Object.keys(telemetry || {}).forEach(function (key) {
      var value = telemetry[key];
      cleanTelemetry[NS.security.sanitizeText(key, 50)] =
        typeof value === "number" ? value : NS.security.sanitizeText(value, 80);
    });

    var savedAt = new Date().toISOString();
    var telemetryMap = vehicleTelemetry();
    telemetryMap[vehicleId] = {
      vehicleId: vehicleId,
      attributes: cleanTelemetry,
      updatedAt: savedAt
    };
    NS.store.set("vehicleTelemetry", telemetryMap);

    var probability = Number(prediction && prediction.probability);
    var result = {
      vehicleId: vehicleId,
      target: "failure_imminent",
      prediction: prediction && Number(prediction.prediction) === 1 ? 1 : 0,
      needsMaintenance: !!(prediction && prediction.needs_maintenance),
      probability: Number.isFinite(probability) ? probability : null,
      predictedAt: savedAt,
      predictedBy: NS.auth.current().id
    };
    var predictionMap = maintenancePredictions();
    predictionMap[vehicleId] = result;
    NS.store.set("maintenancePredictions", predictionMap);
    audit(
      "ml-prediction",
      NS.auth.current().id,
      vehicle.plate + " · " + (result.probability === null ? "n/a" : Math.round(result.probability * 100) + "%")
    );
    return result;
  }

  function fuelForVehicle(vehicleId) {
    return fuelRecords().filter(function (f) {
      return f.vehicleId === vehicleId;
    });
  }

  function seedVehicles() {
    var img = function (file) {
      return "/shared/img/fleet/" + file;
    };
    return [
      {
        id: "veh_mirage_g4",
        name: "Mirage G4 GLX 2023",
        brand: "Mitsubishi",
        model: "Mirage G4 GLX",
        year: 2023,
        type: "Sedan",
        transmission: "Automatic",
        fuel: "Gasoline",
        seats: 5,
        luggage: 2,
        dailyRate: 1500,
        plate: "CDO-1001",
        image: img("mirage-g4.jpg"),
        description: "Compact sedan for downtown CDO, mall runs, and airport transfers.",
        features: ["Bluetooth", "Touchscreen", "Eco mode", "Fuel efficient"],
        status: "available"
      },
      {
        id: "veh_strada",
        name: "Strada GLS 2.4D 2WD AT 2024",
        brand: "Mitsubishi",
        model: "Strada GLS 2.4D",
        year: 2024,
        type: "Pickup",
        transmission: "Automatic",
        fuel: "Diesel",
        seats: 5,
        luggage: 5,
        dailyRate: 2800,
        plate: "CDO-4001",
        image: img("strada.jpg"),
        description: "Diesel pickup for cargo, site visits, and rough provincial roads.",
        features: ["2WD", "Bed liner", "Tow hook", "Diesel torque"],
        status: "available"
      },
      {
        id: "veh_soluto_mt",
        name: "Soluto 1.4 LX MT 2019",
        brand: "Kia",
        model: "Soluto 1.4 LX",
        year: 2019,
        type: "Sedan",
        transmission: "Manual",
        fuel: "Gasoline",
        seats: 5,
        luggage: 2,
        dailyRate: 1200,
        plate: "CDO-1002",
        image: img("soluto-mt.jpg"),
        description: "Budget-friendly sedan for everyday city errands.",
        features: ["Manual gearbox", "Compact park", "USB charging"],
        status: "available"
      },
      {
        id: "veh_stargazer",
        name: "Stargazer 1.5 GLS IVT 2024",
        brand: "Hyundai",
        model: "Stargazer 1.5 GLS",
        year: 2024,
        type: "Van",
        transmission: "Automatic",
        fuel: "Gasoline",
        seats: 7,
        luggage: 3,
        dailyRate: 2200,
        plate: "CDO-3001",
        image: img("stargazer.jpg"),
        description: "Family MPV with third-row seating for group trips around CDO.",
        features: ["IVT automatic", "Third row", "Rear AC", "Sliding doors"],
        status: "available"
      },
      {
        id: "veh_l300_i",
        name: "L300-I FB MT 2023",
        brand: "Mitsubishi",
        model: "L300 FB",
        year: 2023,
        type: "Van",
        transmission: "Manual",
        fuel: "Diesel",
        seats: 3,
        luggage: 8,
        dailyRate: 2500,
        plate: "CDO-3002",
        image: img("l300-i.jpg"),
        description: "FB van for deliveries, bulk cargo, and commercial hauls.",
        features: ["Flatbed body", "Diesel", "High payload"],
        status: "available"
      },
      {
        id: "veh_l300_ii",
        name: "L300-II FB MT 2024",
        brand: "Mitsubishi",
        model: "L300 FB",
        year: 2024,
        type: "Van",
        transmission: "Manual",
        fuel: "Diesel",
        seats: 3,
        luggage: 8,
        dailyRate: 2500,
        plate: "CDO-3003",
        image: img("l300-ii.jpg"),
        description: "Second L300 unit for cargo and market runs.",
        features: ["Flatbed body", "Diesel", "High payload"],
        status: "available"
      },
      {
        id: "veh_l300_iii",
        name: "L300-III FB MT 2025",
        brand: "Mitsubishi",
        model: "L300 FB",
        year: 2025,
        type: "Van",
        transmission: "Manual",
        fuel: "Diesel",
        seats: 3,
        luggage: 8,
        dailyRate: 2600,
        plate: "CDO-3004",
        image: img("l300-iii.jpg"),
        description: "Newer L300 FB van for heavier commercial bookings.",
        features: ["Flatbed body", "Diesel", "High payload"],
        status: "available"
      },
      {
        id: "veh_l300_iv",
        name: "L300-IV FB MT",
        brand: "Mitsubishi",
        model: "L300 FB",
        year: 2024,
        type: "Van",
        transmission: "Manual",
        fuel: "Diesel",
        seats: 3,
        luggage: 8,
        dailyRate: 2500,
        plate: "CDO-3005",
        image: img("l300-iv.jpg"),
        description: "L300 FB van ready for warehouse and provincial cargo.",
        features: ["Flatbed body", "Diesel", "High payload"],
        status: "available"
      },
      {
        id: "veh_l300_v",
        name: "L300-V FB MT 2025",
        brand: "Mitsubishi",
        model: "L300 FB",
        year: 2025,
        type: "Van",
        transmission: "Manual",
        fuel: "Diesel",
        seats: 3,
        luggage: 8,
        dailyRate: 2600,
        plate: "CDO-3006",
        image: img("l300-v.jpg"),
        description: "Fifth L300 unit for fleet overflow bookings.",
        features: ["Flatbed body", "Diesel", "High payload"],
        status: "available"
      },
      {
        id: "veh_ertiga",
        name: "Suzuki Ertiga MT 2020",
        brand: "Suzuki",
        model: "Ertiga",
        year: 2020,
        type: "Van",
        transmission: "Manual",
        fuel: "Gasoline",
        seats: 7,
        luggage: 3,
        dailyRate: 1800,
        plate: "CDO-3007",
        image: img("ertiga.jpg"),
        description: "Seven-seat MPV for family rides and hotel transfers.",
        features: ["Third row", "Manual gearbox", "Fuel efficient"],
        status: "available"
      },
      {
        id: "veh_soluto_at",
        name: "Kia Soluto AT 2019",
        brand: "Kia",
        model: "Soluto",
        year: 2019,
        type: "Sedan",
        transmission: "Automatic",
        fuel: "Gasoline",
        seats: 5,
        luggage: 2,
        dailyRate: 1300,
        plate: "CDO-1003",
        image: img("soluto-at.jpg"),
        description: "Automatic Soluto sedan for easy city driving.",
        features: ["Automatic", "Compact park", "Air-conditioning"],
        status: "available"
      },
      {
        id: "veh_mirage_hatch",
        name: "Mirage Hatchback",
        brand: "Mitsubishi",
        model: "Mirage Hatchback",
        year: 2022,
        type: "Sedan",
        transmission: "Automatic",
        fuel: "Gasoline",
        seats: 5,
        luggage: 1,
        dailyRate: 1400,
        plate: "CDO-1004",
        image: img("mirage-hatch.jpg"),
        description: "Hatchback for light travel and tight CDO parking.",
        features: ["Hatch access", "Eco mode", "Compact park"],
        status: "available"
      }
    ];
  }

  function seedBookings() {
    return [];
  }

  function seedDrivers() {
    return [
      {
        id: "drv_001",
        fullName: "Jason Hipiga",
        driverLicense: "N02-98-112233",
        typeDriverLicense: "Professional",
        licenseExpiry: "2028-06-30",
        status: "active",
        dutyStatus: "on_call",
        phone: "09170001111",
        createdAt: "2026-01-15T08:00:00.000Z"
      },
      {
        id: "drv_002",
        fullName: "Adrian Zanro Ares",
        driverLicense: "N03-04-778899",
        typeDriverLicense: "Professional",
        licenseExpiry: "2029-03-15",
        status: "active",
        dutyStatus: "regular",
        phone: "09170003333",
        createdAt: "2026-01-15T08:00:00.000Z"
      },
      {
        id: "drv_003",
        fullName: "Kenneth Mendoza",
        driverLicense: "N04-06-221144",
        typeDriverLicense: "Professional",
        licenseExpiry: "2028-11-30",
        status: "active",
        dutyStatus: "regular",
        phone: "09170004444",
        createdAt: "2026-01-15T08:00:00.000Z"
      }
    ];
  }

  function seedVehicleRegs() {
    return vehicles().map(function (v, idx) {
      return {
        id: "reg_" + v.id,
        vehicleId: v.id,
        plateNumber: v.plate,
        renewalScheduledDay: "15",
        nextRegRenewal: "2027-0" + ((idx % 9) + 1) + "-15",
        updatedAt: "2026-01-15T08:00:00.000Z"
      };
    });
  }

  function seedMaintenances() {
    return [
      {
        id: "mnt_001",
        vehicleId: "veh_mirage_g4",
        maintenanceType: "Oil change",
        scheduledDate: "2026-09-20",
        performedAt: "",
        finished: false,
        notes: "Routine service",
        createdAt: "2026-09-01T08:00:00.000Z"
      }
    ];
  }

  function seedFuelRecords() {
    return vehicles().map(function (v) {
      return {
        id: "fuel_" + v.id,
        vehicleId: v.id,
        fuelType: v.fuel || "Gasoline",
        recordedAt: "2026-01-15T08:00:00.000Z",
        notes: "Initial fuel type from registration"
      };
    });
  }

  function ensureErdSeed() {
    if (!drivers().length) saveDrivers(seedDrivers());
    var vs = vehicles();
    var changed = false;
    for (var i = 0; i < vs.length; i++) {
      if (typeof vs[i].mileage !== "number") {
        vs[i].mileage = 12000 + i * 1500;
        changed = true;
      }
      if (!vs[i].yearPurchased) {
        vs[i].yearPurchased = vs[i].year || 2024;
        changed = true;
      }
    }
    if (changed) saveVehicles(vs);
    if (!vehicleRegs().length && vs.length) saveVehicleRegs(seedVehicleRegs());
    if (!maintenances().length) saveMaintenances(seedMaintenances());
    if (!fuelRecords().length && vs.length) saveFuelRecords(seedFuelRecords());
    if (!payments().length) {
      var pays = [];
      bookings().forEach(function (b) {
        if (b.paymentStatus === "paid" && b.payment) {
          pays.push({
            id: "pay_" + NS.security.randomHex(6),
            bookingId: b.id,
            bookingRef: b.ref,
            amount: b.total,
            paymentMethod: b.payment.method || b.paymentMethod || "cash",
            referenceNumber: b.payment.authCode || "",
            paymentDate: b.payment.paidAt || b.updatedAt,
            paymentStatus: "paid",
            brand: b.payment.brand || "",
            createdAt: b.payment.paidAt || b.updatedAt
          });
        }
      });
      savePayments(pays);
    }
    var users = NS.store.get("users", []);
    var userChanged = false;
    for (var u = 0; u < users.length; u++) {
      if (users[u].address === undefined) {
        users[u].address = "";
        userChanged = true;
      }
      if (users[u].department === undefined) {
        users[u].department = users[u].role === "staff" ? "Rental-Incharge" : users[u].role === "admin" ? "Administration" : "";
        userChanged = true;
      }
    }
    if (userChanged) NS.store.set("users", users);

    /* Accounts (drivers included) live on the server; none is created in the browser any more. */
    var ds = drivers();
    var dsChanged = false;
    for (var di = 0; di < ds.length; di++) {
      if (!ds[di].dutyStatus) {
        ds[di].dutyStatus = di === 0 ? "on_call" : "regular";
        dsChanged = true;
      }
    }
    if (dsChanged) saveDrivers(ds);
  }

  /* One-time wipe so the FIFO queue starts empty. Later bookings keep their queue numbers. */
  function clearStoredBookingsOnce() {
    var key = "bookingReset";
    if (NS.store.get(key) === "fifo-20261013") return;
    saveBookings([]);
    savePayments([]);
    saveRatings([]);
    saveThreads(threads().filter(function (t) {
      return !t.bookingId;
    }));
    NS.store.set(key, "fifo-20261013");
  }

  /* Replace the demo fleet with the current seed list (white/gray Mirage–L300 lineup). */
  function refreshFleetOnce() {
    var key = "fleetReset";
    if (NS.store.get(key) === "fleet-20261104b") return;
    NS.store.set("vehicles", seedVehicles());
    saveVehicleRegs(seedVehicleRegs());
    saveFuelRecords(seedFuelRecords());
    NS.store.set("maintenances", seedMaintenances());
    NS.store.set("vehicleTelemetry", {});
    NS.store.set("maintenancePredictions", {});
    NS.store.set(key, "fleet-20261104b");
    audit("seed", "system", "Fleet photos updated to real Mirage / Strada / Soluto / Stargazer / L300 / Ertiga units.");
  }

  /*
   * One-time clean-up when sign-in moved to the server: the passwords (and the shared demo ones) that
   * older versions kept in this browser are removed, along with accounts that only ever existed here.
   */
  function purgeLegacyAccountsOnce() {
    var key = "authMigrated";
    if (NS.store.get(key) === "server-auth-20261114") return;
    var kept = NS.store
      .get("users", [])
      .filter(function (u) {
        return u && u.apiId != null;
      })
      .map(function (u) {
        var copy = Object.assign({}, u);
        delete copy.passwordHash;
        delete copy.salt;
        return copy;
      });
    NS.store.set("users", kept);
    try {
      Object.keys(localStorage).forEach(function (name) {
        if (name.indexOf("idrive_lock_") === 0) localStorage.removeItem(name);
      });
      sessionStorage.removeItem("idrive_reset_ticket");
    } catch (e) {
      /* nothing else to clear */
    }
    NS.store.set(key, "server-auth-20261114");
  }

  function seedIfNeeded() {
    if (!NS.store.get("seeded", false)) {
      NS.store.set("users", []);
      NS.store.set("vehicles", seedVehicles());
      NS.store.set("bookings", seedBookings());
      NS.store.set("audit", []);
      NS.store.set("threads", []);
      NS.store.set("drivers", seedDrivers());
      NS.store.set("vehicleRegs", []);
      NS.store.set("maintenances", seedMaintenances());
      NS.store.set("fuelRecords", []);
      NS.store.set("payments", []);
      NS.store.set("ratings", []);
      NS.store.set("vehicleTelemetry", {});
      NS.store.set("maintenancePredictions", {});
      NS.store.set("seeded", true);
      NS.store.set("fleetReset", "fleet-20261104b");
      saveVehicleRegs(seedVehicleRegs());
      saveFuelRecords(seedFuelRecords());
      audit("seed", "system", "Initial fleet loaded.");
    } else {
      patchVehicleImages();
    }
    purgeLegacyAccountsOnce();
    migrateLegacyInbox();
    ensureErdSeed();
    clearStoredBookingsOnce();
    refreshFleetOnce();
    refreshDriversOnce();
  }

  /* Swap the demo chauffeur pair for the current roster when nothing else has been saved. */
  function refreshDriversOnce() {
    var key = "driverReset";
    if (NS.store.get(key) === "drivers-20261118") return;
    var current = drivers();
    var demoOnly =
      !current.length ||
      current.every(function (d) {
        return d.fullName === "Rico Manalo" || d.fullName === "Ana Belmonte";
      });
    if (demoOnly) saveDrivers(seedDrivers());
    NS.store.set(key, "drivers-20261118");
  }

  function migrateLegacyInbox() {
    var inbox = NS.store.get("inbox", []) || [];
    if (!inbox.length) return;
    var existing = threads();
    for (var i = 0; i < inbox.length; i++) {
      var m = inbox[i];
      var already = false;
      for (var t = 0; t < existing.length; t++) {
        if (existing[t].legacyId === m.id) already = true;
      }
      if (already) continue;
      existing.unshift({
        id: "thd_" + NS.security.randomHex(8),
        kind: "contact",
        topic: m.topic || "Contact",
        legacyId: m.id,
        bookingId: null,
        bookingRef: "",
        customerId: null,
        customerName: m.name || "Guest",
        customerEmail: m.email || "",
        customerPhone: "",
        status: "open",
        unreadStaff: true,
        unreadCustomer: false,
        messages: [
          {
            id: m.id || "msg_" + NS.security.randomHex(6),
            fromRole: "customer",
            fromUserId: null,
            fromName: m.name || "Guest",
            body: m.message || "",
            at: m.at || new Date().toISOString()
          }
        ],
        createdAt: m.at || new Date().toISOString(),
        updatedAt: m.at || new Date().toISOString()
      });
    }
    saveThreads(existing);
    NS.store.set("inbox", []);
  }

  function patchVehicleImages() {
    var seeded = seedVehicles();
    var byId = {};
    for (var s = 0; s < seeded.length; s++) byId[seeded[s].id] = seeded[s].image;
    var list = vehicles();
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      if (byId[list[i].id] && list[i].image !== byId[list[i].id]) {
        list[i].image = byId[list[i].id];
        changed = true;
      }
    }
    if (changed) saveVehicles(list);
  }

  /* Laravel `vehicles` has no rate/image/specs columns; those stay local, matched by plate then type. */
  function catalogVehicle(row, seeded) {
    var plate = String(row.plate_number || "").toUpperCase();
    var byType = null;
    for (var i = 0; i < seeded.length; i++) {
      if (plate && String(seeded[i].plate || "").toUpperCase() === plate) return seeded[i];
      if (!byType && seeded[i].type === row.type) byType = seeded[i];
    }
    return byType;
  }

  function fromApiVehicle(row, local, seeded) {
    var catalog = catalogVehicle(row, seeded);
    var base = local || {
      id: "veh_api_" + row.vehicle_id,
      transmission: (catalog && catalog.transmission) || "—",
      fuel: (catalog && catalog.fuel) || "—",
      luggage: catalog && catalog.luggage != null ? catalog.luggage : 0,
      dailyRate: catalog ? catalog.dailyRate : null,
      image: (catalog || seeded[0]).image,
      description: (catalog && catalog.description) || "",
      features: (catalog && catalog.features) || [],
      status: "available"
    };
    var apiFeatures = Array.isArray(row.features)
      ? row.features.map(function (f) {
          return typeof f === "string" ? f : f && f.feature;
        }).filter(Boolean)
      : null;
    return Object.assign({}, base, {
      apiId: row.vehicle_id,
      name: row.name || (local && local.name) || row.brand + " " + row.model + " " + row.year_model,
      brand: row.brand,
      model: row.model,
      year: Number(row.year_model),
      yearPurchased: Number(row.year_purchased),
      type: row.type,
      transmission: row.transmission || base.transmission,
      fuel: row.fuel || base.fuel,
      seats: Number(row.capacity),
      luggage: row.luggage != null ? Number(row.luggage) : base.luggage,
      mileage: Number(row.mileage),
      plate: row.plate_number,
      image:
        local && /^data:image\//i.test(local.image || "")
          ? local.image
          : row.image || base.image,
      description: row.description || base.description,
      features: (apiFeatures && apiFeatures.length) ? apiFeatures : base.features,
      status: row.status || base.status,
      dailyRate: row.daily_rate != null
        ? Number(row.daily_rate)
        : (base.dailyRate || (catalog && catalog.dailyRate) || null)
    });
  }

  function syncVehiclesFromApi() {
    if (!NS.api) return Promise.reject(new Error("API client not loaded."));
    return NS.api.vehicles.all().then(applyVehicleRows);
  }

  function applyVehicleRows(rows) {
    var byPlate = {};
    vehicles().forEach(function (v) {
      if (v.plate) byPlate[String(v.plate).toUpperCase()] = v;
    });
    var seeded = seedVehicles();
    var list = rows.map(function (row) {
      return fromApiVehicle(row, byPlate[String(row.plate_number).toUpperCase()], seeded);
    });
    saveVehicles(list);
    remapVehicleIdsFromApi();
    return list;
  }

  function apiDay(s) {
    return s ? String(s).slice(0, 10) : "";
  }

  function apiTime(s) {
    return s ? String(s).slice(0, 5) : "";
  }

  /* Backend uses lowercase snake statuses that already match the app (e.g. "return_requested"). */
  function toApiStatus(status) {
    return String(status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
  }

  function fromApiStatus(status) {
    return String(status || "pending").trim().toLowerCase().replace(/\s+/g, "_");
  }

  function apiIdIndex(list) {
    var map = {};
    list.forEach(function (x) {
      if (x.apiId != null) map[x.apiId] = x.id;
    });
    return map;
  }

  /*
   * Server rows replace their local copy (matched by apiId) but keep local-only fields such as
   * booking refs, card details, or a disabled flag. Local records without an apiId survive only if keepLocal says so.
   */
  function mergeFromApi(local, rows, idKey, idPrefix, map, keepLocal) {
    var known = {};
    local.forEach(function (x) {
      if (x.apiId != null) known[x.apiId] = x;
    });
    var merged = rows.map(function (row) {
      var prev = known[row[idKey]];
      return Object.assign({}, prev, map(row, prev), {
        id: prev ? prev.id : idPrefix + row[idKey],
        apiId: row[idKey]
      });
    });
    return merged.concat(
      local.filter(function (x) {
        return x.apiId == null && keepLocal(x);
      })
    );
  }

  function apiUser(row, prev) {
    return {
      email: row.email || (prev && prev.email) || "",
      role: row.role || (prev && prev.role) || "customer",
      firstName: row.first_name || (prev && prev.firstName) || "",
      lastName: row.last_name || (prev && prev.lastName) || "",
      phone: row.phone || (prev && prev.phone) || "",
      address: row.address || (prev && prev.address) || "",
      department: row.department || (prev && prev.department) || "",
      licenseNo: row.license_no || (prev && prev.licenseNo) || "",
      licenseExpiry: apiDay(row.license_expiry) || (prev && prev.licenseExpiry) || "",
      avatar: (prev && prev.avatar) || "",
      status: row.status || (prev && prev.status) || "active",
      birthdate: apiDay(row.birthdate) || (prev && prev.birthdate) || "",
      privacyAcceptedAt: row.privacy_accepted_at || (prev && prev.privacyAcceptedAt) || "",
      isBadRenter: !!(row.is_bad_renter || (prev && prev.isBadRenter)),
      badRenterReason: row.bad_renter_reason || (prev && prev.badRenterReason) || "",
      badRenterLabeledBy: row.bad_renter_labeled_by || (prev && prev.badRenterLabeledBy) || "",
      badRenterLabeledAt: row.bad_renter_labeled_at || (prev && prev.badRenterLabeledAt) || "",
      authProvider: row.auth_provider || (prev && prev.authProvider) || "password",
      passwordSet: row.has_password != null ? !!row.has_password : prev && prev.passwordSet !== undefined ? prev.passwordSet : true,
      createdAt: row.created_at
    };
  }

  /*
   * Links local records that have no apiId to the server row they describe (rowKey(row) === localKey(x)),
   * then drops older copies of that row, so the local record keeps its id and password.
   * Returns the surviving list and a map of dropped id -> surviving id.
   */
  function adoptServerRows(local, rows, idKey, rowKey, localKey) {
    var byKey = {};
    rows.forEach(function (r) {
      var k = rowKey(r);
      if (k) byKey[k] = r[idKey];
    });
    var owner = {};
    local.forEach(function (x) {
      var k = x.apiId == null ? localKey(x) : null;
      if (k && byKey[k] != null && !owner[byKey[k]]) {
        x.apiId = byKey[k];
        owner[x.apiId] = x.id;
      }
    });
    var renamed = {};
    var list = local.filter(function (x) {
      var keep = !owner[x.apiId] || owner[x.apiId] === x.id;
      if (!keep) renamed[x.id] = owner[x.apiId];
      return keep;
    });
    return { list: list, renamed: renamed };
  }

  function remapBookingRefs(field, renamed) {
    if (!Object.keys(renamed).length) return;
    var list = bookings();
    list.forEach(function (b) {
      if (renamed[b[field]]) b[field] = renamed[b[field]];
    });
    saveBookings(list);
  }

  /*
   * The server decides which accounts this person may see (a renter gets only their own). Whatever
   * the browser cached beyond that is dropped, so nobody else's details linger after a sync.
   */
  function syncUsersFromApi(users) {
    NS.store.set(
      "users",
      mergeFromApi(NS.store.get("users", []), users, "user_id", "usr_api_", function (r, prev) {
        return apiUser(r, prev);
      }, function () {
        return false;
      })
    );
  }

  function syncDriversFromApi(rows) {
    var userIds = apiIdIndex(NS.store.get("users", []));
    var adopted = adoptServerRows(drivers(), rows, "driver_id", function (r) {
      return r.user_id != null ? userIds[r.user_id] : "";
    }, function (d) {
      return d.userId || "";
    });
    saveDrivers(
      mergeFromApi(adopted.list, rows, "driver_id", "drv_api_", function (r, prev) {
        return {
          fullName: r.full_name,
          driverLicense: r.driver_license,
          typeDriverLicense: r.type_driver_license || "Professional",
          licenseExpiry: apiDay(r.license_expiry),
          status: String(r.status).toLowerCase() === "active" ? "active" : "inactive",
          dutyStatus: r.duty_status === "on_call" ? "on_call" : "regular",
          phone: r.phone || (prev && prev.phone) || "",
          userId: (prev && prev.userId) || (r.user_id != null && userIds[r.user_id]) || null,
          createdAt: r.created_at
        };
      }, function (d) {
        return !!d.userId;
      })
    );
    remapBookingRefs("driverDetailsId", adopted.renamed);
  }

  /* Typed ID fields from sync (photos stay on the id-document route). */
  function driverInfoFromApiDoc(doc, prevInfo) {
    var out = Object.assign({}, prevInfo || {});
    if (!doc) return out;
    if (doc.license_name) out.licenseName = doc.license_name;
    if (doc.license_name && !out.fullName) out.fullName = doc.license_name;
    if (doc.license_no) {
      out.license_no = doc.license_no;
      out.licenseNo = doc.license_no;
    }
    if (doc.license_expiry) {
      out.license_expiry = apiDay(doc.license_expiry);
      out.licenseExpiry = out.license_expiry;
    }
    if (doc.dl_codes) {
      out.dl_codes = doc.dl_codes;
      out.licenseClass = doc.dl_codes;
    }
    if (doc.license_address) {
      out.licenseAddress = doc.license_address;
      if (!out.address) out.address = doc.license_address;
    }
    if (doc.emergency_phone) out.emergencyPhone = doc.emergency_phone;
    if (doc.id_type) out.idType = doc.id_type;
    if (doc.id_number) out.idNumber = doc.id_number;
    if (doc.id_expiry) out.idExpiry = apiDay(doc.id_expiry);
    if (doc.birthdate) out.birthdate = apiDay(doc.birthdate);
    /* Prefer server photos when the sync payload includes them (usually hidden). */
    if (doc.license_photo) out.licensePhoto = doc.license_photo;
    if (doc.id_photo) out.idPhoto = doc.id_photo;
    if (doc.parent_id_photo) out.parentIdPhoto = doc.parent_id_photo;
    return out;
  }

  /* Merge only: sync replaces the local mirror from the API. It never deletes rows in Postgres. */
  function syncBookingsFromApi(rows) {
    var vehicleIds = apiIdIndex(vehicles());
    var driverIds = apiIdIndex(drivers());
    var userIds = apiIdIndex(NS.store.get("users", []));
    function locName(rel) {
      return rel && rel.name ? rel.name : "";
    }
    var adopted = adoptServerRows(bookings(), rows, "booking_id", function (r) {
      return r.ref || "";
    }, function (b) {
      return b.ref || "";
    });
    if (Object.keys(adopted.renamed).length) {
      var pays = payments();
      pays.forEach(function (p) {
        if (adopted.renamed[p.bookingId]) p.bookingId = adopted.renamed[p.bookingId];
      });
      savePayments(pays);
    }
    var mergedBookings = mergeFromApi(adopted.list, rows, "booking_id", "bkg_api_", function (r, prev) {
        var start = apiDay(r.start_date);
        var end = apiDay(r.end_date) || start;
        var days = Number(r.days) || Math.max(1, Math.round((new Date(end) - new Date(start)) / 86400000) || 1);
        var chauffeur = String(r.drive_mode || "").toLowerCase() === "chauffeur";
        var doc = r.renter_document || r.renterDocument || null;
        var serverStatus = fromApiStatus(r.status);
        /* Keep a local return request if the PUT has not landed on the server yet. */
        if (
          prev &&
          prev.status === "return_requested" &&
          (serverStatus === "confirmed" || serverStatus === "ongoing")
        ) {
          var localT = Date.parse(prev.updatedAt || 0);
          var serverT = Date.parse(r.updated_at || 0);
          if (!isNaN(localT) && (isNaN(serverT) || localT > serverT)) {
            serverStatus = "return_requested";
          }
        }
        var mapped = {
          vehicleId: vehicleIds[r.vehicle_id] || "veh_api_" + r.vehicle_id,
          vehicleName: nameFromVehicleRelation(r.vehicle) || (prev && prev.vehicleName) || "",
          startDate: start,
          endDate: end,
          days: days,
          pickupTime: apiTime(r.pickup_time),
          returnTime: apiTime(r.return_time),
          numberOfPassengers: Number(r.number_of_passengers) || 1,
          driveMode: chauffeur ? "chauffeur" : "self",
          driverOption: chauffeur ? "Chauffeur" : "Self-drive",
          driverDetailsId: r.driver_id ? driverIds[r.driver_id] || null : null,
          fuelBeforeRent: r.fuel_before_rent || "",
          fuelUponReturn: r.fuel_upon_return || "",
          paymentMethod: r.payment_method || "",
          status: serverStatus,
          dateReserve: r.date_reserve,
          paymentStatus: String(r.payment_status).toLowerCase() === "paid" ? "paid" : "unpaid",
          cancelReason: r.cancel_reason || (prev && prev.cancelReason) || "",
          cancelledAt: r.cancelled_at || (prev && prev.cancelledAt) || "",
          returnRequestedAt: r.return_requested_at || (prev && prev.returnRequestedAt) || "",
          returnNotes: r.return_notes || (prev && prev.returnNotes) || "",
          startRequestedAt: r.start_requested_at || "",
          subtotal: Number(r.subtotal) || 0,
          extras: Number(r.extras) || 0,
          total: Number(r.total) || (Number(r.subtotal) || 0) + (Number(r.extras) || 0),
          driverInfo: driverInfoFromApiDoc(doc, prev && prev.driverInfo)
        };
        if (prev && !/^bkg_api_/.test(prev.id)) return mapped;
        if (prev) return mapped;
        /* Someone else's booking arrives without a name or reference: it only blocks those dates. */
        return Object.assign(
          {
            ref: r.ref || (r.anonymous ? "" : "IDR-" + r.booking_id),
            userId: r.anonymous ? "" : userIds[r.user_id] || "usr_api_" + r.user_id,
            anonymous: !!r.anonymous,
            pickup: locName(r.pickup_location || r.pickupLocation),
            dropoff: locName(r.dropoff_location || r.dropoffLocation),
            addons: [],
            payment: null,
            notes: r.notes || "",
            returnNotes: r.return_notes || "",
            createdAt: r.created_at,
            updatedAt: r.updated_at
          },
          mapped
        );
      }, function (b) {
        /* Drop old local-only demo bookings after sync. Keep only a fresh
           in-flight create (no apiId yet) so pushBookingToApi can finish. */
        if (!getVehicle(b.vehicleId)) return false;
        var created = Date.parse(b.createdAt || b.updatedAt || 0);
        return !isNaN(created) && Date.now() - created < 5 * 60 * 1000;
      });
    ensureQueueNumbers(mergedBookings);
    saveBookings(mergedBookings);
  }

  function syncPaymentsFromApi(rows) {
    var bookingIds = apiIdIndex(bookings());
    var adopted = adoptServerRows(payments(), rows, "payment_id", function (p) {
      return String(p.reference_number || "").toUpperCase();
    }, function (p) {
      return String(p.referenceNumber || "").toUpperCase();
    });
    savePayments(
      mergeFromApi(adopted.list, rows, "payment_id", "pay_api_", function (p, prev) {
        var booking = getBooking(bookingIds[p.booking_id]);
        return {
          brand: p.brand || (prev && prev.brand) || "",
          last4: p.account_last4 || (prev && prev.last4) || "",
          holder: p.holder || (prev && prev.holder) || "",
          bookingId: booking ? booking.id : null,
          bookingRef: booking ? booking.ref : "BKG-" + p.booking_id,
          amount: Number(p.amount) || 0,
          paymentMethod: p.payment_method || "",
          referenceNumber: p.reference_number || "",
          paymentDate: apiDay(p.payment_date),
          paymentStatus: String(p.payment_status || "").toLowerCase(),
          receipt: p.receipt || (prev && prev.receipt) || "",
          createdAt: p.created_at
        };
      }, function (p) {
        return !!getBooking(p.bookingId);
      })
    );
  }

  function syncVehicleRecordsFromApi(fuelRows, maintenanceRows, regRows) {
    var vehicleIds = apiIdIndex(vehicles());
    function vehicleId(apiId) {
      return vehicleIds[apiId] || "veh_api_" + apiId;
    }
    function vehicleExists(x) {
      var seeded = x.id === "fuel_" + x.vehicleId || x.id === "reg_" + x.vehicleId || x.id === "mnt_001";
      return !seeded && !!getVehicle(x.vehicleId);
    }
    saveFuelRecords(
      mergeFromApi(fuelRecords(), fuelRows, "fuel_record_id", "fuel_api_", function (f, prev) {
        return {
          vehicleId: vehicleId(f.vehicle_id),
          vehicleName: nameFromVehicleRelation(f.vehicle) || (prev && prev.vehicleName) || "",
          fuelType: f.fuel_type,
          recordedAt: apiDay(f.recorded_at) || apiDay(f.created_at),
          notes: f.notes || ""
        };
      }, vehicleExists)
    );
    saveMaintenances(
      mergeFromApi(maintenances(), maintenanceRows, "maintenance_id", "mnt_api_", function (m, prev) {
        return {
          vehicleId: vehicleId(m.vehicle_id),
          vehicleName: nameFromVehicleRelation(m.vehicle) || (prev && prev.vehicleName) || "",
          maintenanceType: m.maintenance_type,
          scheduledDate: apiDay(m.scheduled_date),
          performedAt: apiDay(m.performed_at),
          finished: m.finished === true || String(m.finished).toLowerCase() === "true",
          notes: m.notes || (prev && prev.notes) || "",
          createdAt: m.created_at
        };
      }, vehicleExists)
    );
    saveVehicleRegs(
      mergeFromApi(vehicleRegs(), regRows, "registration_id", "reg_api_", function (r, prev) {
        return {
          vehicleId: vehicleId(r.vehicle_id),
          vehicleName: nameFromVehicleRelation(r.vehicle) || (prev && prev.vehicleName) || "",
          plateNumber: r.plate_number,
          renewalScheduledDay: r.renewal_scheduled_day != null ? String(r.renewal_scheduled_day) : "",
          nextRegRenewal: apiDay(r.next_reg_renewal),
          updatedAt: r.updated_at
        };
      }, vehicleExists)
    );
  }

  /* Loads every Laravel table into local storage so staff pages show database records. */
  var SYNCED_KEYS = ["vehicles", "users", "drivers", "bookings", "payments", "fuelRecords", "maintenances", "vehicleRegs"];

  function syncedWriteCounts() {
    return SYNCED_KEYS.map(function (k) {
      return NS.store.writeCount(k);
    }).join(",");
  }

  function fetchAllFromApiLegacy() {
    return Promise.all([
      NS.api.vehicles.all(),
      NS.api.users.all(),
      NS.api.drivers.all(),
      NS.api.bookings.all(),
      NS.api.payments.all(),
      NS.api.fuelRecords.all(),
      NS.api.maintenances.all(),
      NS.api.vehicleRegistrations.all()
    ]).then(function (res) {
      return {
        vehicles: res[0],
        users: res[1],
        drivers: res[2],
        bookings: res[3],
        payments: res[4],
        fuel_records: res[5],
        maintenances: res[6],
        vehicle_registrations: res[7]
      };
    });
  }

  function deskWriteCounts() {
    return (
      NS.store.writeCount("bookings") +
      "," +
      NS.store.writeCount("threads") +
      "," +
      NS.store.writeCount("payments")
    );
  }

  /*
   * Lighter poll for desk pages: bookings, payments, and inbox — without re-merging the whole fleet.
   * Skips only when the user changed those lists during the request (not when vehicles/users were edited).
   */
  function syncDeskFromApi() {
    if (!NS.api) return Promise.reject(new Error("API client not loaded."));
    var before = deskWriteCounts();
    return NS.api
      .sync()
      .catch(function (err) {
        if (err && err.status === 404) {
          return NS.api.bookings.all().then(function (bookingsRes) {
            return {
              bookings: bookingsRes && bookingsRes.data ? bookingsRes.data : bookingsRes || []
            };
          });
        }
        throw err;
      })
      .then(function (data) {
        if (deskWriteCounts() !== before) return false;
        syncBookingsFromApi(data.bookings || []);
        syncPaymentsFromApi(data.payments || []);
        syncThreadsFromApi(data.message_threads || data.messageThreads || []);
        ensureReturnThreadsFromBookings();
        return true;
      });
  }

  /*
   * Resolves true when server data was applied, false when it was skipped because the user saved
   * something locally while the request was in flight (that change is newer than the snapshot).
   */
  function syncAllFromApi() {
    if (!NS.api) return Promise.reject(new Error("API client not loaded."));
    var before = syncedWriteCounts();
    return NS.api
      .sync()
      .catch(function (err) {
        if (err && err.status === 404) return fetchAllFromApiLegacy();
        throw err;
      })
      .then(function (data) {
        if (syncedWriteCounts() !== before) return false;
        applyVehicleRows(data.vehicles || []);
        syncUsersFromApi(data.users || []);
        syncDriversFromApi(data.drivers || []);
        syncBookingsFromApi(data.bookings || []);
        syncPaymentsFromApi(data.payments || []);
        syncVehicleRecordsFromApi(data.fuel_records || [], data.maintenances || [], data.vehicle_registrations || []);
        backfillFleetVehicleNames();
        syncThreadsFromApi(data.message_threads || data.messageThreads || []);
        ensureReturnThreadsFromBookings();
        return true;
      });
  }

  function syncThreadsFromApi(rows) {
    if (!Array.isArray(rows)) return;
    var liveBookings = bookings();
    var bookingById = {};
    var bookingByApi = {};
    liveBookings.forEach(function (b) {
      bookingById[b.id] = b;
      if (b.apiId != null) bookingByApi[b.apiId] = b;
    });
    /* Server emptied the inbox — drop local ghosts so the badge cannot stay stuck. */
    if (!rows.length) {
      saveThreads(
        threads().filter(function (t) {
          if (t.apiId != null) return false;
          if (t.bookingId && !bookingById[t.bookingId]) return false;
          var created = Date.parse(t.createdAt || t.updatedAt || 0);
          return !isNaN(created) && Date.now() - created < 5 * 60 * 1000;
        })
      );
      return;
    }
    var userByApi = {};
    NS.store.get("users", []).forEach(function (u) {
      if (u.apiId != null) userByApi[u.apiId] = u;
    });
    var local = threads();
    var byApi = {};
    var byBooking = {};
    local.forEach(function (t) {
      if (t.apiId != null) byApi[t.apiId] = t;
      if (t.bookingId) byBooking[t.bookingId] = t;
    });
    rows.forEach(function (r) {
      var booking = r.booking_id != null ? bookingByApi[r.booking_id] : null;
      var prev = byApi[r.thread_id] || (booking && byBooking[booking.id]) || null;
      var customer = r.customer_id != null ? userByApi[r.customer_id] : null;
      var messages = (r.messages || []).map(function (m) {
        return {
          id: "msg_api_" + m.message_id,
          apiId: m.message_id,
          fromRole: m.from_role === "staff" ? "staff" : "customer",
          fromUserId: m.from_user_id
            ? (userByApi[m.from_user_id] && userByApi[m.from_user_id].id) || "usr_api_" + m.from_user_id
            : null,
          fromName: m.from_name || "",
          body: m.body || "",
          at: m.sent_at || m.created_at || new Date().toISOString()
        };
      });
      var thread = {
        id: prev ? prev.id : "thd_api_" + r.thread_id,
        apiId: r.thread_id,
        kind: r.kind || "booking",
        topic: r.topic || "Message",
        bookingId: booking ? booking.id : (prev && prev.bookingId) || null,
        bookingRef: booking ? booking.ref : (prev && prev.bookingRef) || "",
        customerId: customer
          ? customer.id
          : r.customer_id != null
            ? "usr_api_" + r.customer_id
            : (prev && prev.customerId) || null,
        customerName: r.customer_name || (prev && prev.customerName) || "",
        customerEmail: r.customer_email || (prev && prev.customerEmail) || "",
        customerPhone: r.customer_phone || (prev && prev.customerPhone) || "",
        status: r.status || "open",
        unreadStaff: !!r.unread_staff,
        unreadCustomer: !!r.unread_customer,
        messages: messages.length ? messages : (prev && prev.messages) || [],
        createdAt: r.created_at || (prev && prev.createdAt) || new Date().toISOString(),
        updatedAt: r.updated_at || (prev && prev.updatedAt) || new Date().toISOString()
      };
      byApi[r.thread_id] = thread;
      if (thread.bookingId) byBooking[thread.bookingId] = thread;
    });
    var merged = [];
    var seen = {};
    Object.keys(byApi).forEach(function (k) {
      var t = byApi[k];
      if (seen[t.id]) return;
      seen[t.id] = 1;
      merged.push(t);
    });
    local.forEach(function (t) {
      if (t.apiId != null || seen[t.id]) return;
      if (t.bookingId && !bookingById[t.bookingId]) return;
      if (t.bookingId && byBooking[t.bookingId] && byBooking[t.bookingId].apiId != null) return;
      seen[t.id] = 1;
      merged.push(t);
    });
    saveThreads(merged);
  }

  /* If bookings say return_requested but inbox has no return thread, open one for the desk. */
  function ensureReturnThreadsFromBookings() {
    bookings().forEach(function (b) {
      if (b.status !== "return_requested") return;
      var customer = NS.auth.userById(b.userId) || {
        id: b.userId,
        firstName: "Customer",
        lastName: "",
        email: "",
        phone: ""
      };
      var thread = openReturnThread(b, customer, true);
      if (!thread.messages || !thread.messages.length) {
        pushThreadMessage(
          thread,
          "customer",
          customer,
          "Customer requested vehicle return for " +
            b.ref +
            " at " +
            (b.dropoff || "the return location") +
            ". Please accept the return at the desk."
        );
        saveThread(thread);
      }
    });
  }

  function warnApiFailure(err) {
    console.warn("iDrive: change was not saved to the server.", err);
    if (NS.ui && NS.ui.toast) NS.ui.toast("Saved here, but it was not accepted: " + apiErrorMessage(err), "err");
  }

  /*
   * Mirrors a local save to Laravel: updates when the record already has an apiId, otherwise creates it
   * and stores the new id back on the local record so later edits update the same row.
   */
  function pushToApi(resource, storeKey, local, body, apiIdKey) {
    if (!NS.api || !local) return Promise.resolve(null);
    var request = local.apiId != null ? NS.api[resource].update(local.apiId, body) : NS.api[resource].create(body);
    return request.then(function (saved) {
      if (local.apiId == null && saved && saved[apiIdKey] != null) {
        var list = NS.store.get(storeKey, []);
        for (var i = 0; i < list.length; i++) if (list[i].id === local.id) list[i].apiId = saved[apiIdKey];
        NS.store.set(storeKey, list);
      }
      return saved;
    }, function (err) {
      warnApiFailure(err);
      return null;
    });
  }

  function removeFromApi(resource, apiId) {
    if (!NS.api || apiId == null) return;
    NS.api[resource].remove(apiId).catch(warnApiFailure);
  }

  function todayISO() {
    return localISODate(new Date());
  }

  function notifyRenterBadLabel(target, reason, labeledBy) {
    var staffName = labeledBy
      ? NS.security.sanitizeText((labeledBy.firstName || "") + " " + (labeledBy.lastName || ""), 80)
      : "iDrive desk";
    var body =
      "Your account was labeled Bad Renter. Reason: " +
      reason +
      ". Staff who labeled you: " +
      (staffName || "iDrive desk") +
      ".";
    var existing = threads().filter(function (t) {
      return t.kind === "notice" && (t.customerId === target.id || t.customerEmail === target.email);
    })[0];
    if (existing) {
      pushThreadMessage(existing, "staff", labeledBy, body);
      existing.topic = "Account labeled Bad Renter";
      existing.unreadCustomer = true;
      existing.unreadStaff = false;
      return saveThread(existing);
    }
    var thread = {
      id: "thd_" + NS.security.randomHex(8),
      kind: "notice",
      topic: "Account labeled Bad Renter",
      bookingId: null,
      bookingRef: "",
      customerId: target.id,
      customerName: NS.security.sanitizeText((target.firstName || "") + " " + (target.lastName || ""), 80),
      customerEmail: target.email || "",
      customerPhone: target.phone || "",
      status: "open",
      unreadStaff: false,
      unreadCustomer: true,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    pushThreadMessage(thread, "staff", labeledBy || { firstName: "iDrive", lastName: "desk" }, body);
    return saveThread(thread);
  }

  function flagBadRenter(userId, reason, labeledBy) {
    reason = NS.security.sanitizeText(reason || "", 400);
    if (reason.length < 8) throw new Error("Write why this renter is being labeled (at least 8 characters).");
    var list = NS.store.get("users", []);
    var target = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === userId) target = list[i];
    }
    if (!target || target.role !== "customer") throw new Error("Only a renter account can be labeled.");
    target.isBadRenter = true;
    target.badRenterReason = reason;
    target.badRenterLabeledBy = labeledBy && labeledBy.id;
    target.badRenterLabeledAt = new Date().toISOString();
    NS.store.set("users", list);
    notifyRenterBadLabel(target, reason, labeledBy);
    if (NS.api && target.apiId != null && labeledBy && labeledBy.apiId != null) {
      return NS.api.post("/users/" + encodeURIComponent(target.apiId) + "/flag", {
        reason: reason,
        labeled_by: labeledBy.apiId
      }).then(function () {
        return target;
      });
    }
    return Promise.resolve(target);
  }

  function pushUserProfileToApi(user) {
    if (!NS.api || !user || user.apiId == null) return;
    var body = {
      first_name: user.firstName || "",
      last_name: user.lastName || ""
    };
    var canonPhone = NS.validation.canonicalPhone(user.phone || "");
    if (canonPhone) body.phone = canonPhone;
    if (user.address) body.address = user.address;
    if (user.department) body.department = user.department;
    if (user.licenseNo) body.license_no = user.licenseNo;
    if (user.licenseExpiry) body.license_expiry = user.licenseExpiry;
    if (user.birthdate) body.birthdate = user.birthdate;
    if (user.privacyAcceptedAt) body.privacy_accepted_at = user.privacyAcceptedAt;
    NS.api.users.update(user.apiId, body).catch(warnApiFailure);
  }

  function resolveBookingApiId(booking) {
    if (!booking) return null;
    if (booking.apiId != null && booking.apiId !== "") return booking.apiId;
    var fromLocalId = String(booking.id || "").match(/^bkg_api_(\d+)$/);
    if (fromLocalId) return Number(fromLocalId[1]);
    if (!booking.ref) return null;
    var list = bookings();
    for (var i = 0; i < list.length; i++) {
      if (list[i].ref === booking.ref && list[i].apiId != null && list[i].apiId !== "") {
        return list[i].apiId;
      }
      var m = String(list[i].id || "").match(/^bkg_api_(\d+)$/);
      if (list[i].ref === booking.ref && m) return Number(m[1]);
    }
    return null;
  }

  function pushBookingStatusToApi(booking) {
    if (!booking || !NS.api) {
      return Promise.resolve(null);
    }
    var apiId = resolveBookingApiId(booking);
    if (apiId == null) {
      return Promise.resolve(null);
    }
    if (booking.apiId == null) {
      booking.apiId = apiId;
      var list = bookings();
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === booking.id || list[i].ref === booking.ref) {
          list[i].apiId = apiId;
        }
      }
      saveBookings(list);
    }
    var body = { status: toApiStatus(booking.status) };
    if (booking.status === "ongoing" && booking.startRequestedAt) {
      body.start_requested_at = booking.startRequestedAt;
    }
    if (booking.returnNotes) body.return_notes = booking.returnNotes;
    return NS.api.bookings.update(apiId, body).catch(function (err) {
      console.warn("iDrive: booking status was not saved to the server.", err);
      if (NS.ui && NS.ui.toast) NS.ui.toast("Could not save the status change: " + apiErrorMessage(err), "err");
      return null;
    });
  }

  /* Staff/admin pick a driver for a chauffeur booking. Pushes drive_mode + driver_id to the server.
   * The renter's own ID document is never touched — the driver is a separate person. */
  function setBookingDriver(bookingId, driverId, csrf) {
    try {
      if (csrf) NS.security.assertCsrf(csrf);
      else NS.security.issueCsrf();
    } catch (csrfErr) {
      NS.security.issueCsrf();
    }
    requireStaff();
    var booking = getBooking(bookingId);
    if (!booking) throw new Error("Booking not found.");
    var me = assertBookingAccess(booking);
    if (booking.driveMode !== "chauffeur") {
      throw new Error("This booking is not a chauffeur booking.");
    }
    if (booking.status === "ongoing" || booking.status === "return_requested") {
      throw new Error("The assigned driver cannot be changed while the trip is ongoing.");
    }
    var driver = driverId ? getDriver(driverId) : null;
    if (!driver) throw new Error("Pick an active driver to assign.");
    if (driver.status !== "active") throw new Error("That driver is not active.");
    if (driverIsBusy(driver.id, booking.id)) {
      throw new Error(driver.fullName + " is already assigned to another booking.");
    }
    if (driver.apiId == null) throw new Error("This driver is not ready to assign yet.");
    var apiId = resolveBookingApiId(booking);
    if (apiId == null) {
      throw new Error("This booking is not synced yet.");
    }
    var body = { drive_mode: "chauffeur", driver_id: Number(driver.apiId) };
    return NS.api.bookings.update(apiId, body).then(function () {
      booking.driverDetailsId = driver.id;
      booking.updatedAt = new Date().toISOString();
      var list = bookings();
      for (var i = 0; i < list.length; i++) if (list[i].id === booking.id) list[i] = booking;
      saveBookings(list);
      audit("booking-driver", me.id, booking.ref + " → " + (driver ? driver.fullName : "unassigned"));
      return booking;
    }, function (err) {
      throw new Error(apiErrorMessage(err) || "Could not save the driver assignment.");
    });
  }

  /* Display-only fields (name, photo, gear, fuel, features, status) that Laravel does not store. */
  function saveVehicleExtras(plate, extras) {
    var key = String(plate).toUpperCase();
    var list = vehicles();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].plate).toUpperCase() === key) {
        list[i] = Object.assign({}, list[i], extras);
        saveVehicles(list);
        return list[i];
      }
    }
    return null;
  }

  var RENTAL_TERMS = {
    self: {
      title: "Self-drive rental terms",
      intro: "These terms apply when you drive an iDrive CDO vehicle yourself. Read them before you tick the box on the application.",
      sections: [
        {
          heading: "Who can rent",
          items: [
            "You must be at least 21 years old and hold a valid driver’s license that covers the booked vehicle.",
            "You must present that license at pickup. The desk can refuse the keys if the license is expired, restricted, or does not match the renter."
          ]
        },
        {
          heading: "Pickup and return",
          items: [
            "You may pick up the car at Montalvan Burgos, Cagayan de Oro, or ask us to deliver it to an address you enter.",
            "Self-drive pickup is only at Montalvan Burgos. If we deliver, return the car at that delivery address unless the desk confirms a change.",
            "A security deposit is collected when you receive the vehicle and released after it is returned in the same condition."
          ]
        },
        {
          heading: "Fuel, damage, and fines",
          items: [
            "Bring the vehicle back with the same fuel level. A refuel charge applies if it is returned lower.",
            "You are liable for damage, loss, and traffic violations during the rental, including tolls and parking fines.",
            "Report accidents or breakdowns to iDrive CDO as soon as you can. Do not authorize repairs without the desk."
          ]
        },
        {
          heading: "Use of the vehicle",
          items: [
            "Only licensed drivers named on the booking may drive.",
            "Do not use the vehicle for racing, towing, off-road driving, or any illegal activity.",
            "Smoking in the vehicle and carrying prohibited goods are not allowed."
          ]
        }
      ]
    },
    chauffeur: {
      title: "Chauffeur rental terms",
      intro: "These terms apply when an iDrive CDO driver takes the trip. Read them before you tick the box on the application.",
      sections: [
        {
          heading: "Who can book",
          items: [
            "You must be at least 18 years old and present a valid government ID that matches the booking.",
            "You do not need a driver’s license. The assigned chauffeur drives the vehicle."
          ]
        },
        {
          heading: "Itinerary and route",
          items: [
            "Pickup and drop-off are the addresses and pins you enter on the application.",
            "The trip stays on the agreed itinerary and route unless the desk approves a change.",
            "Extra stops, a longer route, or a later return may add overtime or extra charges."
          ]
        },
        {
          heading: "Time, meals, and lodging",
          items: [
            "Overtime is charged when the trip runs past the booked return time.",
            "You cover the driver’s meals and lodging when the trip needs them (long hours, overnight, or out-of-town).",
            "Waiting time beyond a short courtesy wait may be billed as overtime."
          ]
        },
        {
          heading: "Conduct",
          items: [
            "Treat the chauffeur and the vehicle with care. Harassment or unsafe requests are grounds to end the trip.",
            "The chauffeur may refuse unsafe roads, illegal requests, or a number of passengers above the vehicle limit.",
            "Personal belongings left in the vehicle are your responsibility."
          ]
        }
      ]
    },
    account: {
      title: "iDrive CDO rental terms",
      intro: "By creating an account you agree to these terms when you book a self-drive or chauffeur rental from iDrive CDO, Capistrano Montalvan Streets, Cagayan de Oro.",
      sections: [
        {
          heading: "Bookings and payment",
          items: [
            "A booking is a request until the desk confirms it and payment is completed as required.",
            "Rates shown are per day unless noted. Chauffeur trips include the professional driver fee.",
            "Cancellations and date changes follow desk confirmation. Paid amounts may be held or refunded according to that confirmation."
          ]
        },
        {
          heading: "Self-drive",
          items: [
            "Renters must be 21 or older with a valid license. Pickup is only at Montalvan Burgos, or we can deliver to an address you enter. A security deposit is collected when you receive the car.",
            "Return the vehicle in the same condition and with the same fuel level, or charges apply. You are liable for damage, loss, and traffic violations."
          ]
        },
        {
          heading: "With chauffeur",
          items: [
            "Passengers must be 18 or older with a valid government ID.",
            "Overtime, extra stops, and the driver’s meals or lodging when needed are the customer’s responsibility. The trip stays on the agreed route unless the desk approves a change."
          ]
        },
        {
          heading: "Your information",
          items: [
            "We use the details and ID photos you submit to verify the booking and to contact you about the trip.",
            "Questions: 0926 986 4450 · Capistrano Montalvan Streets, Cagayan de Oro, Philippines, 9000."
          ]
        }
      ]
    }
  };

  function rentalTerms(kind) {
    return RENTAL_TERMS[kind] || RENTAL_TERMS.account;
  }

  var CONTRACT_OWNER = {
    name: "iDrive CDO Car Rental Services",
    address: "Capistrano-Montalvan Streets, Cagayan de Oro City",
    contact: "hello@idrivecdo.ph"
  };

  function dash(value) {
    var text = String(value == null ? "" : value).trim();
    return text || "—";
  }

  function contractContextFromBooking(booking) {
    booking = booking || {};
    var vehicle = booking.vehicleId ? getVehicle(booking.vehicleId) : null;
    var customer = null;
    try {
      customer = NS.auth && NS.auth.userById ? NS.auth.userById(booking.userId) : null;
    } catch (e) {
      customer = null;
    }
    var info = booking.driverInfo || {};
    var renterName =
      info.fullName ||
      info.licenseName ||
      (customer ? ((customer.firstName || "") + " " + (customer.lastName || "")).trim() : "") ||
      "";
    var destination =
      booking.driveMode === "chauffeur"
        ? [booking.pickup, booking.dropoff].filter(Boolean).join(" → ")
        : booking.handover === "deliver"
          ? booking.dropoff || booking.pickup || ""
          : booking.pickup || OFFICE_PICKUP;
    return {
      bookingRef: booking.ref || "",
      renterName: renterName,
      renterAddress:
        info.licenseAddress ||
        info.address ||
        info.idAddress ||
        (customer && customer.address) ||
        "",
      renterContact: info.emergencyPhone || (customer && customer.phone) || "",
      renterIdType: info.idType || (booking.driveMode === "chauffeur" ? "Government ID" : "Driver's License"),
      renterIdNo: info.idNumber || info.license_no || info.licenseNo || "",
      vehicleLabel: vehicle
        ? [vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")
        : "",
      plate: vehicle ? vehicle.plate : "",
      dailyRate: vehicle ? vehicle.dailyRate : booking.subtotal && booking.days ? Math.round(booking.subtotal / booking.days) : "",
      days: booking.days || "",
      startDate: booking.startDate || "",
      endDate: booking.endDate || "",
      pickupTime: booking.pickupTime || "",
      returnTime: booking.returnTime || "",
      destination: destination,
      fuel: booking.fuelBeforeRent || "Full",
      odometer: vehicle && vehicle.mileage != null ? vehicle.mileage : "",
      purpose: booking.driveMode === "chauffeur" ? "Chauffeur hire" : "Self-drive rental",
      driveMode: booking.driveMode || "self",
      acceptedAt: booking.contractAcceptedAt || ""
    };
  }

  function rentalContractHtml(context) {
    context = context || {};
    var esc = NS.security.escapeHtml;
    var fmt = NS.ui && NS.ui.fmtDate ? NS.ui.fmtDate : function (v) { return dash(v); };
    var money = NS.ui && NS.ui.peso ? NS.ui.peso : function (v) { return "₱" + dash(v); };
    var rate = context.dailyRate ? money(context.dailyRate) : "—";
    var accepted = context.acceptedAt
      ? String(context.acceptedAt).replace("T", " ").slice(0, 16)
      : "";
    function formatContractWitnessDate(iso) {
      var months = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December"
      ];
      var d = iso ? new Date(String(iso).slice(0, 10) + "T12:00:00") : new Date();
      if (isNaN(d.getTime())) d = new Date();
      return (
        "this " + d.getDate() + " day of " + months[d.getMonth()] + " " + d.getFullYear()
      );
    }
    var witnessWhen = formatContractWitnessDate(context.startDate);
    function line(label, value, wide) {
      return (
        '<div class="contract-field' +
        (wide ? " contract-field-wide" : "") +
        '"><span>' +
        esc(label) +
        "</span><strong>" +
        esc(dash(value)) +
        "</strong></div>"
      );
    }
    return (
      '<div class="rental-contract-doc">' +
      (context.bookingRef
        ? '<p class="contract-ref">Booking ' + esc(context.bookingRef) + "</p>"
        : "") +
      "<h1>Contract of Lease of Motor Vehicle</h1>" +
      "<p class=\"contract-lead\">KNOWN ALL MEN BY THESE PRESENTS:</p>" +
      "<p>This Contract of Lease of Motor Vehicle is made and entered into by and between:</p>" +
      '<div class="contract-parties">' +
      '<section><h2>Renter</h2>' +
      line("Name", context.renterName) +
      line("Address", context.renterAddress) +
      line("Contact", context.renterContact) +
      "</section>" +
      "<section><h2>Owner</h2>" +
      line("Name", CONTRACT_OWNER.name) +
      line("Address", CONTRACT_OWNER.address) +
      line("Contact", CONTRACT_OWNER.contact) +
      "</section></div>" +
      '<h2 class="contract-witnessth">WITNESSETH</h2>' +
      "<p>Whereas the RENTER rent the vehicle with the following details:</p>" +
      '<div class="contract-grid">' +
      line("Vehicle make and year model", context.vehicleLabel) +
      line("Plate #", context.plate) +
      line("Rented from", (context.startDate ? fmt(context.startDate) : "—") + (context.pickupTime ? " · " + context.pickupTime : "")) +
      line("To", (context.endDate ? fmt(context.endDate) : "—") + (context.returnTime ? " · " + context.returnTime : "")) +
      line("Rent per day", rate) +
      line("No. of days", context.days) +
      line("Destination", context.destination, true) +
      line("Fuel no. of bars", context.fuel) +
      line("Odometer", context.odometer) +
      line("Purpose of Rental", context.purpose) +
      "</div>" +
      '<h2 class="contract-accessories-title">Tools and accessories checklist</h2>' +
      '<ul class="contract-check">' +
      "<li><span class=\"contract-box\"></span>OR/CR</li>" +
      "<li><span class=\"contract-box\"></span>Car Jack</li>" +
      "<li><span class=\"contract-box\"></span>Tire Wrench</li>" +
      "<li><span class=\"contract-box\"></span>Seat Cover</li>" +
      "<li><span class=\"contract-box\"></span>Spare Tire</li>" +
      "<li><span class=\"contract-box\"></span>Car Matting</li>" +
      "<li><span class=\"contract-box\"></span>Early Warning Device</li>" +
      "<li><span class=\"contract-box\"></span>Fire Extinguisher</li>" +
      "<li><span class=\"contract-box\"></span>Changing Port</li>" +
      "</ul>" +
      "<h2>Inspection</h2>" +
      "<ul><li>The Renter acknowledges that prior to the making of this lease; the renter has examined the vehicle and confirms that it is in good operational condition.</li>" +
      "<li>Excess hours or a fraction thereof will be charged ₱250.00 per hour. Usage beyond 6 hours will be billed at a rate equivalent to a 1-day or full day's rent.</li>" +
      "<li>If the vehicle is rented clean, you must return it clean otherwise a carwash fee of ₱300.00 will be charged.</li></ul>" +
      "<h2>Rules inside the vehicle</h2>" +
      "<ul><li>Smoking/vaping, drinking of liquor, and using of prohibited drugs inside the vehicle is strictly not allowed. Any damage incurred as a result of such act will be charged accordingly. Penalty is ₱2,000.00.</li>" +
      "<li>For lost key/locked inside the vehicle: If the renter requests the owner to provide the duplicate key, the Renter will pay the actual expenses incurred to locate the rented vehicle.</li>" +
      "<li>Strictly NO PETS allowed inside the vehicle. Penalty is ₱2,000.00.</li></ul>" +
      "<h2>Unauthorized use of vehicle</h2>" +
      "<ul><li>The renter shall assume all liabilities during the duration of the contract for any illegal activities in the use of the herein described motor vehicle.</li>" +
      "<li>Undeclared destination will incur additional charge. Rates vary depending on the actual destination.</li>" +
      "<li>Use of the vehicle is by the renter only and should not be lent, leased, nor sold to any third party.</li>" +
      "<li>Operation of the vehicle is within Mindanao only. Use of the vehicle outside Mindanao should have a written permission from the owner of the vehicle, otherwise, the vehicle will be declared as carnapped.</li>" +
      "<li>If the renter intends to extend the rental period, the renter should inform the owner at least 6 hours before the due of the rental period. Failure to do so, the owner has the right to refuse extension of the rental period.</li></ul>" +
      "<h2>Traffic law violation</h2>" +
      "<ul><li>Renter will pay for all fines and penalties to any traffic violation plus all costs incurred in the event renter fails to make such. Renter agrees that in connection with claimed violations, any information relating to Renter may be submitted to government authorities.</li></ul>" +
      "<h2>Fuel</h2>" +
      "<ul><li>Renter is responsible for returning the vehicle with as much fuel in the tank when received. If the renter returns the vehicle with less fuel than supplied, charges will apply. At the time of the return, the renter will not receive credit/refund for any fuel remaining in the vehicle in excess of the actual fuel level at the time of renting.</li></ul>" +
      "<h2>Reservation</h2>" +
      "<ul><li>In case renter cancels the reservation made, the owner has the right to forfeit the reservation fee paid by the renter.</li></ul>" +
      "<h2>Failure to return vehicle</h2>" +
      "<ul><li>That in case of damage to the vehicle due to accident, the first ₱10,000 costs of repairs shall be the renter’s liabilities. All repairs due to the abusive use shall be accounted/shouldered by the renter. The owner is not obliged to undertake satisfaction of any claim by Renter or its passenger outside the insurance coverage. Any damage should be reported to the owner immediately.</li>" +
      "<li>In case of accident, the LESSEE/Renter shall immediately inform the owner. In the event of loss of life of the renter or of his/her passenger, the OWNER shall not be held liable and hereby be released from the case of any criminal or civil liability; the former hereby acknowledge his/her personal liability to any accident that may arise as a consequence of this contract.</li>" +
      "<li>In the event of loss of foregoing motor vehicle through carnapping, the LESSEE/Renter shall be liable to pay the owner of the current market value of the same vehicle.</li>" +
      "<li>The LESSEE/Renter shall be liable for the daily rental of foregoing motor vehicle during the time of repair until the day the same vehicle is fully repaired and restored to the original condition.</li></ul>" +
      "<h2>Use of tracking device</h2>" +
      "<ul><li>The renter acknowledges that the vehicle has a tracking device (GPS) for the purpose of security and tracking of the rented vehicle. Unauthorized removal of the said device or use of GPS blocking device during the rental period will be charged accordingly and may be reported to the proper authorities for litigation.</li></ul>" +
      '<p class="contract-witness-clause">IN WITNESS WHEREOF, the parties have hereinto set their hands on ' +
      esc(witnessWhen) +
      " at Cagayan de Oro City, Philippines.</p>" +
      '<div class="contract-sign-lines">' +
      '<div class="contract-sign-col"><p class="contract-sig-rule" aria-hidden="true"></p></div>' +
      '<div class="contract-sign-col"><p class="contract-sig-rule" aria-hidden="true"></p></div>' +
      "</div>" +
      '<div class="contract-sign">' +
      "<div><p><strong>Owner</strong></p><p>" +
      esc(CONTRACT_OWNER.name) +
      '</p><p class="fineprint">Valid Id presented: Business / company ID</p><p class="fineprint">ID #: —</p></div>' +
      "<div><p><strong>Renter</strong></p><p>" +
      esc(dash(context.renterName)) +
      '</p><p class="fineprint">Valid ID presented: ' +
      esc(dash(context.renterIdType)) +
      '</p><p class="fineprint">ID #: ' +
      esc(dash(context.renterIdNo)) +
      "</p>" +
      (accepted
        ? '<p class="fineprint">Electronically accepted: ' + esc(accepted) + "</p>"
        : '<p class="fineprint">Pending electronic acceptance on the booking form.</p>') +
      "</div></div>" +
      '<p class="contract-witness-intro">Signed in the presence of:</p>' +
      '<div class="contract-witness-lines">' +
      '<p class="contract-sig-rule" aria-hidden="true"></p>' +
      '<p class="contract-sig-rule" aria-hidden="true"></p>' +
      "</div>" +
      '<div class="contract-notary">' +
      "<p>Republic of the Philippines</p>" +
      "<p>City of Cagayan de Oro) S.S</p>" +
      '<p class="contract-sig-rule contract-notary-line" aria-hidden="true"></p>' +
      "<h2>Acknowledgement</h2>" +
      "<p>BEFORE ME, a Notary Public for Cagayan de Oro City and in the Province of Misamis Oriental, on " +
      esc(witnessWhen) +
      ", personally appeared the foregoing, all known to me and known to be the same persons who executed the foregoing instrument and they acknowledged to me that they executed the same as their own free and voluntary act and deed.</p>" +
      "<p>WITNESS MY HAND AND SEAL on the date, place and above written.</p>" +
      '<p class="contract-notary-meta">Doc No. ________.&emsp;Page No. ________.&emsp;Book No. ________.</p>' +
      "</div>" +
      "</div>"
    );
  }

  function isSelfDeliver(booking) {
    if (!booking || booking.driveMode === "chauffeur") return false;
    if (booking.handover === "deliver") return true;
    if (booking.handover === "pickup") return false;
    return !!(booking.dropoff && booking.dropoff !== OFFICE_PICKUP);
  }

  NS.domain = {
    OFFICE_PICKUP: OFFICE_PICKUP,
    LOCATIONS: LOCATIONS,
    rentalTerms: rentalTerms,
    rentalContractHtml: rentalContractHtml,
    contractContextFromBooking: contractContextFromBooking,
    CONTRACT_OWNER: CONTRACT_OWNER,
    isSelfDeliver: isSelfDeliver,
    ADDONS: ADDONS,
    vehicles: vehicles,
    syncVehiclesFromApi: syncVehiclesFromApi,
    remapVehicleIdsFromApi: remapVehicleIdsFromApi,
    syncAllFromApi: syncAllFromApi,
    syncDeskFromApi: syncDeskFromApi,
    pushUserProfileToApi: pushUserProfileToApi,
    ensureCustomerOnApi: ensureCustomerOnApi,
    apiUser: apiUser,
    saveVehicleExtras: saveVehicleExtras,
    bookings: bookings,
    fifoOrder: fifoOrder,
    filoOrder: filoOrder,
    bookingQueueText: bookingQueueText,
    firstBookingToCheck: firstBookingToCheck,
    audit: audit,
    auditLog: auditLog,
    getVehicle: getVehicle,
    vehicleDisplayName: vehicleDisplayName,
    backfillFleetVehicleNames: backfillFleetVehicleNames,
    getBooking: getBooking,
    isAvailable: isAvailable,
    bookedRanges: bookedRanges,
    occupiedDateMap: occupiedDateMap,
    ageFromBirthdate: ageFromBirthdate,
    flagBadRenter: flagBadRenter,
    ongoingBookingForVehicle: ongoingBookingForVehicle,
    vehicleIsBusy: vehicleIsBusy,
    hasValidIdInfo: hasValidIdInfo,
    availableVehicles: availableVehicles,
    AVAILABILITY_LABELS: AVAILABILITY_LABELS,
    vehicleAvailability: vehicleAvailability,
    reservedUntil: reservedUntil,
    quote: quote,
    RESERVATION_DOWNPAYMENT: RESERVATION_DOWNPAYMENT,
    RESERVATION_LEAD_DAYS: RESERVATION_LEAD_DAYS,
    isReservationBooking: isReservationBooking,
    amountDueForBooking: amountDueForBooking,
    createBooking: createBooking,
    pushBookingToApi: pushBookingToApi,
    apiErrorMessage: apiErrorMessage,
    payBooking: payBooking,
    setBookingStatus: setBookingStatus,
    removeBookingFromDesk: removeBookingFromDesk,
    setBookingDriver: setBookingDriver,
    cancelBooking: cancelBooking,
    requestTripStart: requestTripStart,
    startTrip: startTrip,
    requestVehicleReturn: requestVehicleReturn,
    acceptVehicleReturn: acceptVehicleReturn,
    pendingReturns: pendingReturns,
    rateBooking: rateBooking,
    getRatingForBooking: getRatingForBooking,
    ratingsForVehicle: ratingsForVehicle,
    vehicleRatingSummary: vehicleRatingSummary,
    activeBookingForUser: activeBookingForUser,
    assertOneCarAtATime: assertOneCarAtATime,
    ongoingBookingForUser: ongoingBookingForUser,
    myBookings: myBookings,
    allBookings: allBookings,
    saveVehicle: saveVehicle,
    removeVehicle: removeVehicle,
    releaseVehicleToAvailable: releaseVehicleToAvailable,
    getDriver: getDriver,
    drivers: drivers,
    activeDrivers: activeDrivers,
    availableDrivers: availableDrivers,
    driverIsBusy: driverIsBusy,
    createDriverAccount: createDriverAccount,
    saveDriver: saveDriver,
    removeDriver: removeDriver,
    DRIVER_FUEL_LEVELS: DRIVER_FUEL_LEVELS,
    currentDriver: currentDriver,
    driverTrips: driverTrips,
    driverGetTrip: driverGetTrip,
    driverSetTripStatus: driverSetTripStatus,
    driverUpdateFuel: driverUpdateFuel,
    vehicleRegs: vehicleRegs,
    saveVehicleReg: saveVehicleReg,
    regsForVehicle: regsForVehicle,
    maintenances: maintenances,
    saveMaintenance: saveMaintenance,
    maintenanceForVehicle: maintenanceForVehicle,
    telemetryForVehicle: telemetryForVehicle,
    predictionForVehicle: predictionForVehicle,
    saveMaintenancePrediction: saveMaintenancePrediction,
    fuelRecords: fuelRecords,
    saveFuelRecord: saveFuelRecord,
    fuelForVehicle: fuelForVehicle,
    payments: payments,
    cashlessReceipt: cashlessReceipt,
    allPayments: allPayments,
    PAYMENT_STATUSES: PAYMENT_STATUSES,
    PAYMENT_BRANDS: PAYMENT_BRANDS,
    recordPayment: recordPayment,
    setPaymentStatus: setPaymentStatus,
    report: report,
    fleetRepairStats: fleetRepairStats,
    seedIfNeeded: seedIfNeeded,
    sendContact: sendContact,
    replyToThread: replyToThread,
    markThreadRead: markThreadRead,
    getThread: getThread,
    staffThreads: staffThreads,
    myThreads: myThreads,
    staffUnreadCount: staffUnreadCount,
    incomingBookings: incomingBookings,
    ensureBookingThread: ensureBookingThread
  };
})(window);
