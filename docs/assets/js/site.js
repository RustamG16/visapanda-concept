/* VisaPanda homepage script. Vanilla JS; GSAP core (vendored) only for the stamp press.
   The page works without this file: every stamp and clip has a static state. */
(function () {
  "use strict";
  var doc = document;
  var root = doc.documentElement;
  var VPc = window.VP || {};
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var REST = [-6, 3, -3, 5, -8, 2, 4, -5];

  /* ---------- Brand name and contact placeholders ---------- */
  Array.prototype.forEach.call(doc.querySelectorAll("[data-brand]"), function (el) {
    if (VPc.BRAND_NAME) el.textContent = VPc.BRAND_NAME;
  });
  Array.prototype.forEach.call(doc.querySelectorAll("[data-contact]"), function (el) {
    var k = el.getAttribute("data-contact");
    var v = k === "email" ? VPc.CONTACT_EMAIL : k === "telegram" ? VPc.CONTACT_TELEGRAM : "";
    if (!v) return;
    if (k === "email") { el.innerHTML = ""; var a = doc.createElement("a"); a.href = "mailto:" + v; a.textContent = v; el.appendChild(a); }
    else { el.textContent = v; }
  });

  /* ---------- Language: keep the hash on the switch, remember the choice ---------- */
  function langLinks() { return doc.querySelectorAll("[data-lang-switch], [data-lang-pick]"); }
  function syncHash() {
    Array.prototype.forEach.call(doc.querySelectorAll("[data-lang-switch]"), function (a) {
      var base = a.getAttribute("href").split("#")[0];
      a.setAttribute("href", base + (location.hash || ""));
    });
  }
  syncHash();
  window.addEventListener("hashchange", syncHash);
  Array.prototype.forEach.call(langLinks(), function (a) {
    a.addEventListener("click", function () {
      var l = a.getAttribute("data-lang-switch") || a.getAttribute("data-lang-pick");
      try { localStorage.setItem("vp-lang", l); } catch (e) {}
    });
  });

  /* ---------- Drawer ---------- */
  var nav = doc.getElementById("site-nav");
  var openBtn = doc.querySelector("[data-nav-open]");
  var closeBtn = doc.querySelector("[data-nav-close]");
  if (nav && openBtn) {
    openBtn.hidden = false;
    var lastFocus = null;
    var inertEls = function () { return doc.querySelectorAll("main, footer, .bottom-bar, .proto-note, .site-header__tools, .logo, .skip-link"); };
    var setOpen = function (open) {
      nav.classList.toggle("is-open", open);
      openBtn.setAttribute("aria-expanded", open ? "true" : "false");
      root.classList.toggle("nav-open", open);
      Array.prototype.forEach.call(inertEls(), function (el) { if (open) el.setAttribute("inert", ""); else el.removeAttribute("inert"); });
      if (open) { lastFocus = doc.activeElement; (closeBtn || nav.querySelector("a")).focus(); }
      else if (lastFocus) { lastFocus.focus(); }
    };
    openBtn.addEventListener("click", function () { setOpen(true); });
    if (closeBtn) closeBtn.addEventListener("click", function () { setOpen(false); });
    Array.prototype.forEach.call(nav.querySelectorAll("a"), function (a) {
      a.addEventListener("click", function () { if (nav.classList.contains("is-open")) { nav.classList.remove("is-open"); openBtn.setAttribute("aria-expanded", "false"); root.classList.remove("nav-open"); Array.prototype.forEach.call(inertEls(), function (el) { el.removeAttribute("inert"); }); } });
    });
    doc.addEventListener("keydown", function (ev) {
      if (!nav.classList.contains("is-open")) return;
      if (ev.key === "Escape") { setOpen(false); return; }
      if (ev.key === "Tab") {
        var f = nav.querySelectorAll("a, button");
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && doc.activeElement === first) { ev.preventDefault(); last.focus(); }
        else if (!ev.shiftKey && doc.activeElement === last) { ev.preventDefault(); first.focus(); }
      }
    });
    var mq = window.matchMedia("(min-width: 1024px)");
    var onMq = function () { if (mq.matches && nav.classList.contains("is-open")) setOpen(false); };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
  }

  /* ---------- Contact form: a prototype, never sends ---------- */
  var form = doc.getElementById("contact-form");
  if (form) {
    var fName = doc.getElementById("f-name"), fMail = doc.getElementById("f-email");
    var setErr = function (input, msg) {
      var err = doc.getElementById(input.id + "-err");
      if (!err) return;
      if (msg) { err.textContent = msg; err.hidden = false; input.setAttribute("aria-invalid", "true"); }
      else { err.textContent = ""; err.hidden = true; input.removeAttribute("aria-invalid"); }
    };
    var checkName = function () { var bad = !fName.value.trim(); setErr(fName, bad ? form.getAttribute("data-err-name") : ""); return !bad; };
    var checkMail = function () { var bad = !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fMail.value.trim()); setErr(fMail, bad ? form.getAttribute("data-err-email") : ""); return !bad; };
    if (fName && fMail) {
      fName.addEventListener("blur", function () { if (fName.value) checkName(); });
      fMail.addEventListener("blur", function () { if (fMail.value) checkMail(); });
      fName.addEventListener("input", function () { if (fName.hasAttribute("aria-invalid")) checkName(); });
      fMail.addEventListener("input", function () { if (fMail.hasAttribute("aria-invalid")) checkMail(); });
    }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var out = form.querySelector(".form__result");
      var okName = fName ? checkName() : true, okMail = fMail ? checkMail() : true;
      if (!okName || !okMail) {
        if (out) { out.textContent = form.getAttribute("data-err-all") || ""; out.classList.add("is-error"); }
        (okName ? fMail : fName).focus();
        return;
      }
      if (out) { out.classList.remove("is-error"); out.textContent = form.getAttribute("data-result") || ""; }
    });
  }
  /* Sticker links pre-select "I am a" */
  Array.prototype.forEach.call(doc.querySelectorAll("a[data-role]"), function (a) {
    a.addEventListener("click", function () {
      var sel = doc.getElementById("f-role");
      if (sel) sel.value = a.getAttribute("data-role");
    });
  });

  /* ---------- Bottom bar: becomes "Send" while the form is in view ---------- */
  var bar = doc.querySelector("[data-primary-action]");
  if (bar && form && "IntersectionObserver" in window) {
    var sendMode = false;
    var setMode = function (send) {
      if (send === sendMode) return;
      sendMode = send;
      bar.textContent = bar.getAttribute(send ? "data-label-send" : "data-label-talk");
      if (send) bar.setAttribute("role", "button"); else bar.removeAttribute("role");
    };
    bar.addEventListener("click", function (ev) {
      if (!sendMode) return;
      ev.preventDefault();
      if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event("submit", { cancelable: true }));
    });
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { setMode(en.isIntersecting && en.intersectionRatio >= 0.35); });
    }, { threshold: [0, 0.35, 0.6, 1] }).observe(form);
  }

  /* ---------- Stamps: pressed once, when 40% is in view ---------- */
  function press(el, delaySec) {
    if (el.classList.contains("is-pressed")) return;
    var echo = el.querySelector(".stamp__ring-echo");
    var rest = REST[parseInt(el.getAttribute("data-rest"), 10) % 8] || 0;
    var g = window.gsap;
    if (g) {
      el.classList.add("is-pressed", "is-gsap");
      g.fromTo(el, { scale: 1.15, rotation: rest + 4, opacity: 0 }, { scale: 1, rotation: rest, opacity: 1, duration: 0.28, ease: "power3.out", delay: delaySec || 0, overwrite: true });
      if (echo) g.fromTo(echo, { opacity: 0.35, scale: 1, transformOrigin: "50% 50%" }, { opacity: 0, scale: 1.08, duration: 0.48, ease: "expo.out", delay: (delaySec || 0) + 0.24 });
    } else {
      if (delaySec) { el.style.animationDelay = delaySec + "s"; }
      el.classList.add("is-pressed");
    }
  }

  var stamps = doc.querySelectorAll(".stamp[data-arm]");
  var canObserve = "IntersectionObserver" in window;
  if (reduced || !canObserve) {
    /* At rest from the first paint: nothing to do (CSS shows them). */
  } else {
    var seqGroups = Array.prototype.slice.call(doc.querySelectorAll("[data-seq]"));
    var inSeq = function (el) { return seqGroups.some(function (g) { return g.contains(el); }); };
    var visibleEnough = function (en) {
      var vh = window.innerHeight || root.clientHeight;
      return en.intersectionRatio >= 0.4 || en.intersectionRect.height >= 0.4 * vh;
    };
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!visibleEnough(en)) return;
        obs.unobserve(en.target);
        if (en.target.hasAttribute("data-seq")) {
          Array.prototype.forEach.call(en.target.querySelectorAll(".stamp[data-arm]"), function (s, i) { press(s, i * 0.36); });
        } else {
          press(en.target, 0);
        }
      });
    }, { threshold: [0, 0.2, 0.4, 0.6, 1] });
    Array.prototype.forEach.call(stamps, function (s) {
      if (s.hasAttribute("data-hero")) return;
      if (!inSeq(s)) obs.observe(s);
    });
    seqGroups.forEach(function (g) { obs.observe(g); });
    /* Hero ring: once, 400 ms after fonts are ready. */
    var hero = doc.querySelector(".stamp[data-hero]");
    if (hero) {
      var go = function () { setTimeout(function () { press(hero, 0); }, 400); };
      if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(go, go); else go();
    }
  }

  /* ---------- Clips: play in view if motion is allowed; pause button ---------- */
  var clips = doc.querySelectorAll("video[data-clip]");
  Array.prototype.forEach.call(clips, function (v) {
    var btn = v.parentNode ? (v.parentNode.querySelector("[data-clip-toggle]") || (v.parentNode.parentNode && v.parentNode.parentNode.querySelector("[data-clip-toggle]"))) : null;
    /* Phones (under 768 px), Save-Data and reduced motion: nothing loads or plays until the visitor taps the control. */
    var phone = window.matchMedia && window.matchMedia("(max-width: 767px)").matches;
    var allow = !reduced && !saveData && !phone;
    var setBtn = function (playing) {
      if (!btn) return;
      btn.hidden = false;
      btn.setAttribute("aria-pressed", playing ? "false" : "true");
      btn.setAttribute("aria-label", btn.getAttribute(playing ? "data-label-pause" : "data-label-play"));
      var tx = btn.querySelector(".clip-ctl__text");
      if (tx && btn.getAttribute("data-text-pause")) tx.textContent = btn.getAttribute(playing ? "data-text-pause" : "data-text-play");
    };
    setBtn(false);
    var userPaused = false;
    var tryPlay = function () {
      var p = v.play();
      if (p && p.then) p.then(function () { setBtn(true); }, function () { setBtn(false); });
    };
    if (btn) btn.addEventListener("click", function () {
      if (v.paused) { userPaused = false; tryPlay(); } else { userPaused = true; v.pause(); setBtn(false); }
    });
    if (allow && canObserve) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { if (!userPaused && v.paused) tryPlay(); }
          else if (!v.paused) { v.pause(); setBtn(false); }
        });
      }, { threshold: 0.3 }).observe(v);
    }
  });
})();
