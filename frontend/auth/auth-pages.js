(function (global) {
  "use strict";

  var NS = (global.iDrive = global.iDrive || {});
  NS.pages = NS.pages || {};

  function showAlert(form, message, type) {
    var box = document.getElementById("form-alert");
    if (!box && form) {
      box = document.createElement("div");
      box.id = "form-alert";
      box.className = "notice";
      box.style.marginBottom = "1rem";
      var h1 = form.querySelector("h1");
      form.insertBefore(box, h1 && h1.nextSibling ? h1.nextSibling : form.firstChild);
    }
    if (!box) {
      if (message && NS.ui && NS.ui.toast) NS.ui.toast(message, type === "ok" ? "ok" : "err");
      return;
    }
    if (!message) {
      box.hidden = true;
      box.textContent = "";
      return;
    }
    box.hidden = false;
    box.textContent = message;
    box.style.borderColor = type === "ok" ? "rgba(134, 239, 172, 0.9)" : "rgba(155,28,28,0.45)";
    box.style.color = type === "ok" ? "#15803d" : "#9b1c1c";
    if (NS.ui && NS.ui.toast) NS.ui.toast(message, type === "ok" ? "ok" : "err");
  }

  function field(form, name) {
    if (!form) return null;
    return form.elements.namedItem(name) || form.querySelector('[name="' + name + '"]');
  }

  function val(form, name) {
    var el = field(form, name);
    return el && el.value != null ? el.value : "";
  }

  function showSigningIn() {
    if (NS.loading && NS.loading.showSigningIn) NS.loading.showSigningIn();
    else if (NS.loading && NS.loading.show) NS.loading.show("Signing in");
  }

  function hideAuthLoading() {
    if (NS.loading && NS.loading.hide) NS.loading.hide();
  }

  function goAfterSignIn(href) {
    showSigningIn();
    var target = href;
    if (NS.routes && NS.routes.withCacheBust) target = NS.routes.withCacheBust(href);
    location.href = target;
  }

  function setHidden(id, value) {
    var el = document.getElementById(id);
    if (el) el.value = value || "";
  }

  /*
   * Optional ID upload on the register form. Reads the photo with the server ID reader,
   * stores the extracted fields in hidden inputs, and pre-fills the name only when
   * those fields are still empty. Everything stays optional and editable.
   */
  function bindIdUpload(form) {
    var pick = document.getElementById("reg-id-pick");
    var input = document.getElementById("reg-id-input");
    var preview = document.getElementById("reg-id-preview");
    var clear = document.getElementById("reg-id-clear");
    var status = document.getElementById("reg-id-status");
    if (!pick || !input) return;

    function setStatus(msg) {
      if (status) status.textContent = msg || "";
    }

    function showPreview(dataUrl) {
      if (!preview) return;
      if (dataUrl) {
        preview.classList.remove("is-empty");
        preview.innerHTML = '<img src="' + dataUrl.replace(/"/g, "") + '" alt="ID preview">';
      } else {
        preview.classList.add("is-empty");
        preview.textContent = "No ID yet";
      }
      if (clear) clear.hidden = !dataUrl;
      if (pick) pick.textContent = dataUrl ? "Replace ID" : "Upload ID";
    }

    pick.addEventListener("click", function () {
      input.click();
    });

    if (clear) {
      clear.addEventListener("click", function () {
        setHidden("reg-id-data", "");
        setHidden("reg-id-number", "");
        setHidden("reg-id-expiry", "");
        setHidden("reg-id-address", "");
        setHidden("reg-id-birthdate", "");
        showPreview("");
        setStatus("");
      });
    }

    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      input.value = "";
      if (!file) return;
      var check = NS.ocr && NS.ocr.assessQuality
        ? NS.ocr.assessQuality(file, { profile: "document" })
        : Promise.resolve({ ok: true, issues: [] });
      check.then(function (result) {
        var qualityNote = "";
        if (!result.ok) {
          qualityNote = result.issues.map(function (issue) { return issue.message; }).join(" ");
          setStatus(qualityNote + " Trying to read it anyway…");
        }
        NS.ui.readLicensePhoto(file, function (err, dataUrl) {
        if (err) {
          setStatus(err.message || "Could not read that image.");
          return;
        }
        setHidden("reg-id-data", dataUrl);
        showPreview(dataUrl);
        if (!NS.ocr || !NS.ocr.scan) {
          setStatus("ID attached. Automatic reading is unavailable; please type your details.");
          return;
        }
        setStatus("Reading your ID… this can take a few seconds.");
        /* Read the original file: the stored copy is shrunk and recompressed, which blurs small digits. */
        NS.ocr
          .scan(file, function (p) {
            setStatus("Reading your ID… " + Math.round(p * 100) + "%");
          })
          .then(function (data) {
            setHidden("reg-id-number", data.idNumber);
            setHidden("reg-id-expiry", data.expiry);
            setHidden("reg-id-address", data.address);
            setHidden("reg-id-birthdate", data.birthdate);
            // Pre-fill name only if the user has not typed it yet.
            if (data.fullName) {
              var first = field(form, "firstName");
              var lastEl = field(form, "lastName");
              var given = data.nameParts ? data.nameParts.given : "";
              var surname = data.nameParts ? data.nameParts.last : "";
              if (!given || !surname) {
                var parts = data.fullName.split(/\s+/);
                given = parts[0] || "";
                surname = parts.length > 1 ? parts.slice(1).join(" ") : "";
              }
              if (first && !first.value) first.value = given;
              if (lastEl && !lastEl.value && surname) lastEl.value = surname;
            }
            var found = [];
            if (data.fullName) found.push("name");
            if (data.idNumber) found.push("ID number");
            if (data.expiry) found.push("expiry");
            if (data.address) found.push("address");
            if (data.birthdate) {
              found.push("birthdate");
              var birthEl = field(form, "birthdate");
              if (birthEl && !birthEl.value) birthEl.value = data.birthdate;
            }
            setStatus(
              (qualityNote ? qualityNote + " " : "") +
              (found.length
                ? "Read " + found.join(", ") + ". Please review and edit anything that looks off."
                : "ID attached, but we couldn't read the details. Please type them in.")
            );
          })
          .catch(function (e) {
            setStatus(e.message || "Could not read the ID automatically. Please type your details.");
          });
        });
      }).catch(function () {
        setStatus("Could not check that photo. You can type the details in, or try a brighter, sharper picture.");
      });
    });
  }

  var GSI_SRC = "https://accounts.google.com/gsi/client?hl=en";

  function loadGsi() {
    if (global.google && global.google.accounts && global.google.accounts.id) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = GSI_SRC;
      s.async = true;
      s.onload = function () {
        resolve();
      };
      s.onerror = function () {
        reject(new Error("Could not load Google sign-in. Check your connection."));
      };
      document.head.appendChild(s);
    });
  }

  function destinationFor(user) {
    if (user.role === "driver") return NS.routes.href("driverHome");
    if (user.role === "staff" || user.role === "admin") return NS.routes.href("adminHome");
    return NS.routes.href("home");
  }

  /* First Google sign-in has no mobile. Collect one before the account can be used. */
  function promptGooglePhone(form, user) {
    if (document.getElementById("google-phone-form")) return;
    form.hidden = true;
    var gate = document.createElement("form");
    gate.id = "google-phone-form";
    gate.className = "form-card";
    gate.noValidate = true;
    gate.innerHTML =
      '<p class="eyebrow">Account</p>' +
      "<h1>Add your mobile number</h1>" +
      '<p class="fineprint">Google doesn\'t share a mobile number. Add yours so the desk can reach you. Each number can belong to only one account.</p>' +
      '<div class="notice" role="alert" hidden></div>' +
      '<label class="field">Mobile' +
      '<input class="form-control" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXXX" maxlength="24" required></label>' +
      '<button class="btn btn-gold" type="submit">Save number</button>';
    form.parentNode.insertBefore(gate, form.nextSibling);
    var input = gate.querySelector('[name="phone"]');
    var button = gate.querySelector('button[type="submit"]');
    var notice = gate.querySelector(".notice");
    NS.ui.bindAccountPhone(input, {
      button: button,
      userId: user.id,
      ownPhone: function () { return ""; }
    });
    input.focus();
    gate.addEventListener("submit", function (e) {
      e.preventDefault();
      if (input.getAttribute("data-phone-blocked") === "1") return;
      notice.hidden = true;
      button.disabled = true;
      NS.auth.ensurePhoneFree(input.value, user.id).then(function () {
        NS.auth.setPhone(input.value);
        goAfterSignIn(destinationFor(NS.auth.current() || user));
      }).catch(function (err) {
        button.disabled = false;
        notice.hidden = false;
        notice.textContent = (err && err.message) || "Could not save that mobile number.";
        NS.ui.fieldError(input, notice.textContent);
      });
    });
  }

  var GOOGLE_MARK =
    '<svg class="google-g" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>' +
    '<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>' +
    '<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>' +
    '<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>' +
    "</svg>";
  var GOOGLE_BTN_LABEL = GOOGLE_MARK + '<span class="google-label">Google</span>';

  /* "Continue with Google": the credential goes to the backend, which verifies it with Google. */
  function mountGoogleButton(form) {
    var host = document.getElementById("google-signin");
    if (!host || !NS.api || !NS.api.googleConfig) return;
    function unavailable(msg) {
      var slot = host.closest(".google-signin-slot") || host;
      slot.innerHTML =
        '<button type="button" class="btn google-fallback" aria-disabled="true" title="' +
        NS.security.escapeHtml(msg) +
        '">' +
        GOOGLE_BTN_LABEL +
        "</button>";
      slot.querySelector("button").addEventListener("click", function () {
        showAlert(form, msg, "err");
      });
    }
    NS.api
      .googleConfig()
      .then(function (cfg) {
        if (!cfg || !cfg.client_id) throw new Error("Google sign-in isn't set up yet. Use email and password for now.");
        return loadGsi().then(function () {
          return cfg.client_id;
        });
      })
      .then(function (clientId) {
        global.google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: "popup",
          callback: function (resp) {
            showAlert(form, "Checking your Google account…", "ok");
            showSigningIn();
            NS.api
              .googleSignIn(resp.credential)
              .then(function (data) {
                var user = NS.auth.googleSignIn(data);
                if (!NS.validation.canonicalPhone(user.phone)) {
                  hideAuthLoading();
                  promptGooglePhone(form, user);
                  return;
                }
                showAlert(form, "Welcome, " + user.firstName + ". Redirecting…", "ok");
                goAfterSignIn(destinationFor(user));
              })
              .catch(function (err) {
                hideAuthLoading();
                showAlert(form, (err && err.message) || "Google sign-in failed.", "err");
              });
          }
        });
        host.innerHTML = "";
        var slot = host.closest(".google-signin-slot");
        var btnWidth = slot ? Math.floor(slot.getBoundingClientRect().width) : 0;
        if (!btnWidth || btnWidth < 160) btnWidth = 200;
        // Invisible Google control sits on top of our matching "Google" button.
        global.google.accounts.id.renderButton(host, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "signin_with",
          shape: "rectangular",
          logo_alignment: "left",
          locale: "en",
          width: btnWidth
        });
      })
      .catch(function (err) {
        unavailable(
          err && err.name !== "ApiError" && err.message
            ? err.message
            : "Google sign-in is unavailable right now. Use email and password for now."
        );
      });
  }

  NS.pages.login = function login() {
    var form = document.getElementById("login-form");
    if (!form || form.getAttribute("data-bound") === "1") return;
    form.setAttribute("data-bound", "1");

    try {
      if (NS.ui && NS.ui.bindCsrf) NS.ui.bindCsrf(form);
    } catch (e) {
      console.warn("CSRF bind failed", e);
    }

    try {
      if (NS.auth && NS.auth.current && NS.auth.current()) {
        var already = NS.auth.current();
        showSigningIn();
        location.replace(
          already.role === "driver"
            ? NS.routes.href("driverHome")
            : already.role === "staff" || already.role === "admin"
            ? NS.routes.href("adminHome")
            : NS.routes.href("home")
        );
        return;
      }
    } catch (e) {
      console.warn("current() check failed", e);
    }

    var notice = NS.auth.takeNotice && NS.auth.takeNotice();
    if (notice) showAlert(form, notice, "err");

    mountGoogleButton(form);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (NS.ui && NS.ui.clearErrors) NS.ui.clearErrors(form);
      showAlert(form, "", "ok");

      var btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Signing in…";
      }
      showSigningIn();

      NS.auth
        .login(val(form, "email"), val(form, "password"))
        .then(function (user) {
          showAlert(form, "Welcome back, " + user.firstName + ".", "ok");
          var next = NS.ui.qs("next");
          var dest =
            user.role === "driver"
              ? NS.routes.href("driverHome")
              : NS.routes.isSafeNext(next)
              ? NS.routes.base() + next
              : user.role === "staff" || user.role === "admin"
              ? NS.routes.href("adminHome")
              : NS.routes.href("home");
          goAfterSignIn(dest);
        })
        .catch(function (err) {
          hideAuthLoading();
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Sign in";
          }
          try {
            if (NS.ui && NS.ui.bindCsrf) NS.ui.bindCsrf(form);
          } catch (ignore) {}
          showAlert(form, (err && err.message) || "Sign in failed.", "err");
        });
    });
  };

  /*
   * Forgot password, for every account: ask for a 6-digit code by email, confirm it, then choose a new
   * password on the next page. The server answers the same whether or not the address has an account.
   */
  NS.pages.forgot = function forgot() {
    var emailForm = document.getElementById("forgot-email-form");
    var codeForm = document.getElementById("forgot-code-form");
    var accountRow = document.getElementById("forgot-account");
    if (!emailForm || !codeForm || codeForm.getAttribute("data-bound") === "1") return;
    codeForm.setAttribute("data-bound", "1");
    try {
      if (NS.auth && NS.auth.current && NS.auth.current()) {
        location.replace(NS.routes.href("profile"));
        return;
      }
    } catch (e) {
      console.warn("current() check failed", e);
    }

    var chosenEmail = "";
    var sendBtn = document.getElementById("send-code-btn");
    var cooldownTimer = null;

    function notice(message, type) {
      var box = document.getElementById("form-alert");
      if (!box) return;
      box.hidden = !message;
      box.textContent = message || "";
      box.style.borderColor = type === "ok" ? "rgba(134, 239, 172, 0.9)" : "rgba(155,28,28,0.45)";
      box.style.color = type === "ok" ? "#15803d" : "#9b1c1c";
      if (message) NS.ui.toast(message, type === "ok" ? "ok" : "err");
    }

    function showStep(codeStep) {
      emailForm.hidden = !!codeStep;
      accountRow.hidden = !codeStep;
      codeForm.hidden = !codeStep;
      document.getElementById("forgot-account-email").textContent = chosenEmail;
    }

    function startCooldown(seconds) {
      var left = seconds;
      sendBtn.disabled = true;
      sendBtn.textContent = "Resend in " + left + "s";
      clearInterval(cooldownTimer);
      cooldownTimer = setInterval(function () {
        left -= 1;
        if (left <= 0) {
          clearInterval(cooldownTimer);
          sendBtn.disabled = false;
          sendBtn.textContent = "Resend code";
          return;
        }
        sendBtn.textContent = "Resend in " + left + "s";
      }, 1000);
    }

    function codeSent(message) {
      showStep(true);
      notice(message, "ok");
      startCooldown(60);
      var codeInput = field(codeForm, "code");
      if (codeInput) codeInput.focus();
    }

    /* A code asked for less than a minute ago is still valid, so carry on to the code step. */
    function justSent(err) {
      return !!(err && err.status === 429 && /just sent/i.test(err.message || ""));
    }

    emailForm.addEventListener("submit", function (e) {
      e.preventDefault();
      notice("", "ok");
      var email = NS.security.sanitizeEmail(val(emailForm, "email"));
      if (!NS.validation.email(email)) {
        notice("Enter a valid email address.", "err");
        return;
      }
      chosenEmail = email;
      var btn = emailForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      NS.auth.sendResetCode(email).then(codeSent).catch(function (err) {
        if (justSent(err)) {
          codeSent(err.message);
          return;
        }
        notice((err && err.message) || "Could not send the code.", "err");
      }).then(function () {
        if (btn) btn.disabled = false;
      });
    });

    document.getElementById("forgot-change-email").addEventListener("click", function () {
      notice("", "ok");
      codeForm.reset();
      chosenEmail = "";
      showStep(false);
      field(emailForm, "email").focus();
    });

    sendBtn.addEventListener("click", function () {
      notice("", "ok");
      var label = sendBtn.textContent;
      sendBtn.disabled = true;
      sendBtn.textContent = "Sending…";
      NS.auth.sendResetCode(chosenEmail).then(function (message) {
        notice(message, "ok");
        startCooldown(60);
        var codeInput = field(codeForm, "code");
        if (codeInput) codeInput.focus();
      }).catch(function (err) {
        sendBtn.disabled = false;
        sendBtn.textContent = label;
        notice((err && err.message) || "Could not send the code.", "err");
      });
    });

    codeForm.addEventListener("submit", function (e) {
      e.preventDefault();
      notice("", "ok");
      var code = val(codeForm, "code");
      if (String(code || "").replace(/\D/g, "").length !== 6) {
        notice("Enter the 6-digit code from the email.", "err");
        return;
      }
      var btn = codeForm.querySelector('button[type="submit"]');
      btn.disabled = true;
      NS.auth.verifyResetCode(chosenEmail, code).then(function () {
        location.assign(NS.routes.href("resetPassword"));
      }).catch(function (err) {
        btn.disabled = false;
        notice((err && err.message) || "That code is not valid.", "err");
      });
    });
  };

  NS.pages.resetPassword = function resetPassword() {
    var form = document.getElementById("reset-password-form");
    if (!form || form.getAttribute("data-bound") === "1") return;
    form.setAttribute("data-bound", "1");
    try {
      if (NS.auth && NS.auth.current && NS.auth.current()) {
        location.replace(NS.routes.href("profile"));
        return;
      }
    } catch (e) {
      console.warn("current() check failed", e);
    }
    var ticket = NS.auth.readResetTicket && NS.auth.readResetTicket();
    if (!ticket) {
      location.replace(NS.routes.href("forgot"));
      return;
    }
    var emailEl = document.getElementById("reset-account-email");
    if (emailEl) emailEl.textContent = ticket.email;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      showAlert(form, "", "ok");
      var next = val(form, "password");
      if (next !== val(form, "confirmPassword")) {
        showAlert(form, "New passwords do not match.", "err");
        return;
      }
      var issues = NS.security.passwordIssues(next, ticket.email);
      if (issues.length) {
        showAlert(form, "New password: " + issues.join(" "), "err");
        return;
      }
      NS.ui.askYesNo("Save this as your new password?", { title: "Save password", yes: "Yes", no: "No" }).then(function (ok) {
        if (!ok) return;
        var btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        NS.auth.completeVerifiedReset(next, val(form, "confirmPassword")).then(function () {
          form.reset();
          showAlert(form, "Password updated. You can sign in with the new password.", "ok");
          setTimeout(function () {
            location.assign(NS.routes.href("login"));
          }, 1200);
        }).catch(function (err) {
          showAlert(form, (err && err.message) || "Could not save the password.", "err");
          if (btn) btn.disabled = false;
        });
      });
    });
  };

  NS.pages.register = function register() {
    var form = document.getElementById("register-form");
    if (!form || form.getAttribute("data-bound") === "1") return;
    form.setAttribute("data-bound", "1");

    try {
      if (NS.ui && NS.ui.bindCsrf) NS.ui.bindCsrf(form);
    } catch (e) {
      console.warn("CSRF bind failed", e);
    }

    bindIdUpload(form);

    try {
      if (NS.auth && NS.auth.current && NS.auth.current()) {
        var alreadyReg = NS.auth.current();
        location.replace(
          alreadyReg.role === "staff" || alreadyReg.role === "admin"
            ? NS.routes.href("adminHome")
            : NS.routes.href("home")
        );
        return;
      }
    } catch (e) {
      console.warn("current() check failed", e);
    }

    mountGoogleButton(form);
    var submitBtn = form.querySelector('button[type="submit"]');
    if (NS.ui.bindAccountPhone && field(form, "phone")) {
      NS.ui.bindAccountPhone(field(form, "phone"), {
        button: submitBtn,
        ownPhone: function () { return ""; }
      });
    }
    if (NS.ui.bindAccountEmail && field(form, "email")) {
      NS.ui.bindAccountEmail(field(form, "email"), {
        button: submitBtn,
        ownEmail: function () { return ""; }
      });
    }

    var busy = false;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      busy = true;

      if (NS.ui && NS.ui.clearErrors) NS.ui.clearErrors(form);
      showAlert(form, "", "ok");

      var privacy = field(form, "privacy");
      var terms = field(form, "terms");
      var btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Creating…";
      }
      showSigningIn();

      function failRegister(err) {
        busy = false;
        if (btn) {
          var phoneInput = field(form, "phone");
          var emailInput = field(form, "email");
          btn.disabled =
            !!(phoneInput && phoneInput.getAttribute("data-phone-blocked") === "1") ||
            !!(emailInput && emailInput.getAttribute("data-email-blocked") === "1");
          btn.textContent = "Create account";
        }
        try {
          if (NS.ui && NS.ui.bindCsrf) NS.ui.bindCsrf(form);
        } catch (ignore) {}
        var msg = err && err.message ? err.message : "Could not create account.";
        showAlert(form, msg, "err");
        try {
          if (/first name/i.test(msg)) NS.ui.fieldError(field(form, "firstName"), msg);
          else if (/last name/i.test(msg)) NS.ui.fieldError(field(form, "lastName"), msg);
          else if (/password/i.test(msg) && /match/i.test(msg)) NS.ui.fieldError(field(form, "confirmPassword"), msg);
          else if (/password/i.test(msg)) NS.ui.fieldError(field(form, "password"), msg);
          else if (/email/i.test(msg)) NS.ui.fieldError(field(form, "email"), msg);
          else if (/mobile|phone/i.test(msg)) NS.ui.fieldError(field(form, "phone"), msg);
        } catch (ignore) {}
      }

      if (
        (field(form, "phone") && field(form, "phone").getAttribute("data-phone-blocked") === "1") ||
        (field(form, "email") && field(form, "email").getAttribute("data-email-blocked") === "1")
      ) {
        failRegister(new Error("Use an email and mobile number that are not already registered."));
        hideAuthLoading();
        return;
      }

      Promise.resolve().then(function () {
        if (!NS.auth || !NS.auth.register) {
          throw new Error("Auth module failed to load. Refresh the page.");
        }
        try {
          if (NS.ui && NS.ui.bindCsrf) NS.ui.bindCsrf(form);
        } catch (ignore) {}
        var csrfInput = field(form, "csrf");

        /* The server creates the account and signs the new customer in. */
        return NS.auth.register(
          {
            firstName: val(form, "firstName"),
            lastName: val(form, "lastName"),
            email: val(form, "email"),
            phone: val(form, "phone"),
            password: val(form, "password"),
            confirmPassword: val(form, "confirmPassword"),
            birthdate: val(form, "birthdate"),
            privacy: !!(privacy && privacy.checked),
            terms: !!(terms && terms.checked),
            idImage: val(form, "idImage"),
            idNumber: val(form, "idNumber"),
            idExpiry: val(form, "idExpiry"),
            idAddress: val(form, "idAddress"),
            idBirthdate: val(form, "idBirthdate")
          },
          csrfInput ? csrfInput.value : ""
        );
      }).then(function (user) {
        showAlert(form, "Welcome, " + user.firstName + ". Redirecting…", "ok");
        goAfterSignIn(NS.routes.href("home"));
      }).catch(function (err) {
        hideAuthLoading();
        failRegister(err);
      });
    });
  };
})(window);
