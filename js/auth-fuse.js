// Auth UI — vanilla port of auth-fuse.tsx (AuthUI / Typewriter / PasswordInput).
// Split-screen sign-in / sign-up with a typewriter quote panel.
// Email + password go to /api/auth/login|register. "Sign in with Google"
// uses Google's own button and /api/auth/google; it only shows when the
// server has a GOOGLE_CLIENT_ID.
(function () {
  "use strict";

  var root = document.getElementById("auth-root");
  if (!root) return;

  // ─── Bilingual copy ─────────────────────────────────────────────
  var COPY = {
    th: {
      signInHeading: "เข้าสู่ระบบ",
      signInSub: "กรอกอีเมลของคุณด้านล่างเพื่อเข้าสู่ระบบ",
      signUpHeading: "สร้างบัญชีใหม่",
      signUpSub: "กรอกข้อมูลด้านล่างเพื่อสมัครสมาชิก",
      name: "ชื่อ-นามสกุล",
      email: "อีเมล",
      password: "รหัสผ่าน",
      signIn: "เข้าสู่ระบบ",
      signUp: "สมัครสมาชิก",
      noAccount: "ยังไม่มีบัญชี?",
      hasAccount: "มีบัญชีอยู่แล้ว?",
      toSignUp: "สมัครสมาชิก",
      toSignIn: "เข้าสู่ระบบ",
      orContinue: "หรือดำเนินการต่อด้วย",
      google: "ดำเนินการต่อด้วย Google",
      showPw: "แสดงรหัสผ่าน",
      hidePw: "ซ่อนรหัสผ่าน",
      back: "← กลับหน้าหลัก",
      quoteIn: "ยินดีต้อนรับกลับมา การเรียนรู้ยังดำเนินต่อไป",
      quoteUp: "สร้างบัญชีของคุณ เปิดบทใหม่ของการเรียนรู้เรื่องยา",
      quoteBy: "ข้อมูลยา"
    },
    en: {
      signInHeading: "Sign in to your account",
      signInSub: "Enter your email below to sign in",
      signUpHeading: "Create an account",
      signUpSub: "Enter your details below to sign up",
      name: "Full name",
      email: "Email",
      password: "Password",
      signIn: "Sign in",
      signUp: "Sign up",
      noAccount: "Don't have an account?",
      hasAccount: "Already have an account?",
      toSignUp: "Sign up",
      toSignIn: "Sign in",
      orContinue: "Or continue with",
      google: "Continue with Google",
      showPw: "Show password",
      hidePw: "Hide password",
      back: "← Back to home",
      quoteIn: "Welcome back. The journey continues.",
      quoteUp: "Create an account. A new chapter awaits.",
      quoteBy: "Drug Information"
    }
  };

  // Decorative side images (Unsplash). If one fails to load the panel falls
  // back to a plain gradient (see .auth-side default background).
  var IMAGES = {
    signIn:
      "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80",
    signUp:
      "https://images.unsplash.com/photo-1584982751601-97dcc096659c?auto=format&fit=crop&w=1200&q=80"
  };

  var EYE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';

  // ─── State ──────────────────────────────────────────────────────
  var isSignIn = true;
  var typeTimer = 0;

  function lang() {
    return (window.I18N && I18N.getLang && I18N.getLang()) || "th";
  }
  function t(key) {
    var d = COPY[lang()] || COPY.th;
    return d[key] != null ? d[key] : key;
  }

  // ─── Builders ───────────────────────────────────────────────────
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function fieldRow(labelText, input) {
    var row = el("div", "auth-field");
    var id = "f_" + Math.random().toString(36).slice(2, 8);
    var label = el("label", null, labelText);
    label.htmlFor = id;
    input.id = id;
    row.appendChild(label);
    row.appendChild(input);
    return row;
  }

  function textInput(type, name, placeholder, autocomplete) {
    var input = el("input", "auth-input");
    input.type = type;
    input.name = name;
    input.placeholder = placeholder;
    input.required = true;
    if (autocomplete) input.autocomplete = autocomplete;
    return input;
  }

  function passwordRow(autocomplete) {
    var row = el("div", "auth-field");
    var id = "pw_" + Math.random().toString(36).slice(2, 8);

    var label = el("label", null, t("password"));
    label.htmlFor = id;

    var box = el("div", "auth-pw");
    var input = el("input", "auth-input");
    input.type = "password";
    input.name = "password";
    input.id = id;
    input.placeholder = t("password");
    input.required = true;
    if (autocomplete) input.autocomplete = autocomplete;

    var toggle = el("button", "auth-pw-toggle");
    toggle.type = "button";
    toggle.innerHTML = EYE;
    toggle.setAttribute("aria-label", t("showPw"));
    toggle.addEventListener("click", function () {
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      toggle.innerHTML = show ? EYE_OFF : EYE;
      toggle.setAttribute("aria-label", show ? t("hidePw") : t("showPw"));
    });

    box.appendChild(input);
    box.appendChild(toggle);
    row.appendChild(label);
    row.appendChild(box);
    return row;
  }

  function nextUrl() {
    var m = /[?&]next=([^&]+)/.exec(window.location.search);
    var target = m ? decodeURIComponent(m[1]) : "home.html";
    // Only allow same-site relative paths.
    return /^\/?[\w./-]*$/.test(target) && target.indexOf("//") < 0 ? target : "home.html";
  }

  function buildForm() {
    var form = el("form", "auth-form");
    form.autocomplete = "on";

    var head = el("div", "auth-head");
    head.appendChild(el("h1", null, t(isSignIn ? "signInHeading" : "signUpHeading")));
    head.appendChild(el("p", "auth-sub", t(isSignIn ? "signInSub" : "signUpSub")));
    form.appendChild(head);

    var grid = el("div", "auth-grid");
    if (!isSignIn) {
      grid.appendChild(
        fieldRow(t("name"), textInput("text", "name", "John Doe", "name"))
      );
    }
    grid.appendChild(
      fieldRow(t("email"), textInput("email", "email", "m@example.com", "email"))
    );
    grid.appendChild(passwordRow(isSignIn ? "current-password" : "new-password"));

    var errBox = el("p", "auth-error");
    errBox.hidden = true;
    grid.appendChild(errBox);

    var submit = el("button", "auth-btn auth-btn-primary", t(isSignIn ? "signIn" : "signUp"));
    submit.type = "submit";
    grid.appendChild(submit);
    form.appendChild(grid);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      errBox.hidden = true;

      var fd = new FormData(form);
      var payload = {
        email: String(fd.get("email") || "").trim(),
        password: String(fd.get("password") || "")
      };
      if (!isSignIn && fd.get("name")) payload.name = String(fd.get("name")).trim();

      submit.disabled = true;
      submit.textContent = "…";

      fetch("/api/auth/" + (isSignIn ? "login" : "register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (r) {
          return r.json().then(function (data) { return { ok: r.ok, status: r.status, data: data }; });
        })
        .then(function (res) {
          if (res.ok) {
            window.location.href = nextUrl();
            return;
          }
          submit.disabled = false;
          submit.textContent = t(isSignIn ? "signIn" : "signUp");
          errBox.textContent = authError(res.data && res.data.error, res.status);
          errBox.hidden = false;
        })
        .catch(function () {
          submit.disabled = false;
          submit.textContent = t(isSignIn ? "signIn" : "signUp");
          errBox.textContent = authError("network");
          errBox.hidden = false;
        });
    });

    return form;
  }

  function authError(code, status) {
    var l = lang();
    var map = {
      th: {
        invalid_credentials: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
        email_taken: "อีเมลนี้ถูกใช้แล้ว",
        invalid_input: "ข้อมูลไม่ถูกต้อง (รหัสผ่านอย่างน้อย 8 ตัว)",
        too_many_attempts: "ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่",
        network: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้",
        google_invalid: "เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง",
        google_unavailable: "ติดต่อ Google ไม่ได้ ลองใหม่อีกครั้ง",
        google_admin_blocked: "บัญชีผู้ดูแลระบบต้องเข้าด้วยอีเมลและรหัสผ่าน",
        google_other_account: "อีเมลนี้ผูกกับบัญชี Google อื่นอยู่แล้ว",
        _: "เกิดข้อผิดพลาด (" + (status || "?") + ")"
      },
      en: {
        invalid_credentials: "Incorrect email or password",
        email_taken: "That email is already registered",
        invalid_input: "Invalid input (password must be 8+ characters)",
        too_many_attempts: "Too many attempts — please wait a moment",
        network: "Cannot reach the server",
        google_invalid: "Google sign-in failed. Please try again.",
        google_unavailable: "Couldn't reach Google. Please try again.",
        google_admin_blocked: "Admin accounts must sign in with email and password",
        google_other_account: "This email is already linked to another Google account",
        _: "Something went wrong (" + (status || "?") + ")"
      }
    };
    var d = map[l] || map.th;
    return d[code] || d._;
  }

  function buildContainer() {
    var wrap = el("div", "auth-card");
    wrap.appendChild(buildForm());

    var switcher = el("p", "auth-switch");
    switcher.appendChild(document.createTextNode(t(isSignIn ? "noAccount" : "hasAccount") + " "));
    var switchBtn = el("button", "auth-link", t(isSignIn ? "toSignUp" : "toSignIn"));
    switchBtn.type = "button";
    switchBtn.addEventListener("click", function () {
      isSignIn = !isSignIn;
      render();
    });
    switcher.appendChild(switchBtn);
    wrap.appendChild(switcher);

    // Hidden until the server says Google sign-in is set up.
    var divider = el("div", "auth-divider");
    divider.appendChild(el("span", null, t("orContinue")));
    divider.hidden = true;
    wrap.appendChild(divider);

    var google = el("div", "auth-google");
    google.hidden = true;
    wrap.appendChild(google);
    var googleErr = el("p", "auth-error");
    googleErr.hidden = true;
    googleErr.setAttribute("role", "alert");
    wrap.appendChild(googleErr);
    mountGoogle(divider, google, googleErr);

    var back = el("a", "auth-back", t("back"));
    back.href = "home.html";
    wrap.appendChild(back);

    return wrap;
  }

  // ─── Sign in with Google ────────────────────────────────────────
  var googleReady = null;
  var googleErrBox = null;

  function loadGoogle() {
    if (googleReady) return googleReady;
    googleReady = fetch("/api/auth/google-config")
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (cfg) {
        if (!cfg.clientId) return null;
        return new Promise(function (resolve) {
          var s = document.createElement("script");
          s.src = "https://accounts.google.com/gsi/client";
          s.async = true;
          s.onload = function () {
            google.accounts.id.initialize({ client_id: cfg.clientId, callback: onGoogleCredential, ux_mode: "popup" });
            resolve(true);
          };
          s.onerror = function () { resolve(null); };
          document.head.appendChild(s);
        });
      })
      .catch(function () { return null; });
    return googleReady;
  }

  function mountGoogle(divider, box, errBox) {
    googleErrBox = errBox;
    loadGoogle().then(function (ok) {
      if (!ok || !box.isConnected) return;
      divider.hidden = false;
      box.hidden = false;
      google.accounts.id.renderButton(box, {
        theme: "outline", size: "large", shape: "pill", text: "continue_with",
        width: Math.min(400, box.clientWidth || 320), locale: lang()
      });
    });
  }

  function onGoogleCredential(resp) {
    var errBox = googleErrBox;
    if (errBox) errBox.hidden = true;
    fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: resp && resp.credential })
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; });
      })
      .then(function (res) {
        if (res.ok) { window.location.href = nextUrl(); return; }
        throw res;
      })
      .catch(function (res) {
        if (!errBox) return;
        errBox.textContent = res && res.status ? authError(res.data && res.data.error, res.status) : authError("network");
        errBox.hidden = false;
      });
  }

  function buildSide() {
    var side = el("div", "auth-side");
    var src = isSignIn ? IMAGES.signIn : IMAGES.signUp;
    side.style.backgroundImage = 'url("' + src + '")';

    // Detect a broken image and drop back to the gradient.
    var probe = new Image();
    probe.onerror = function () { side.style.backgroundImage = "none"; };
    probe.src = src;

    var overlay = el("div", "auth-side-overlay");
    var quote = el("blockquote", "auth-quote");
    var line = el("p", "auth-quote-text");
    var typed = el("span", "auth-typed");
    line.appendChild(document.createTextNode("“"));
    line.appendChild(typed);
    var cursor = el("span", "auth-cursor", "|");
    line.appendChild(cursor);
    line.appendChild(document.createTextNode("”"));
    quote.appendChild(line);
    quote.appendChild(el("cite", "auth-quote-by", "— " + t("quoteBy")));
    overlay.appendChild(quote);
    side.appendChild(overlay);

    typewriter(typed, t(isSignIn ? "quoteIn" : "quoteUp"), 55);
    return side;
  }

  function typewriter(node, text, speed) {
    if (typeTimer) { clearInterval(typeTimer); typeTimer = 0; }
    var reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) { node.textContent = text; return; }
    var i = 0;
    node.textContent = "";
    typeTimer = setInterval(function () {
      node.textContent += text.charAt(i);
      i++;
      if (i >= text.length) { clearInterval(typeTimer); typeTimer = 0; }
    }, speed);
  }

  // ─── Render ─────────────────────────────────────────────────────
  function render() {
    root.innerHTML = "";
    var pane = el("div", "auth-pane");
    pane.appendChild(buildContainer());
    root.appendChild(pane);
    root.appendChild(buildSide());
  }

  render();
  if (window.I18N && I18N.onChange) I18N.onChange(render);
})();
