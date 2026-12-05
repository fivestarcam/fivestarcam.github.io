/* MeterForge site: the launch-list form, header and mobile menu, tap-to-enlarge screenshots and scroll reveals. */

/* ---------------------------------------------------------------------------
   Settings

   The "Get notified" forms post to /api/notify (a Cloudflare Pages Function, see
   functions/api/notify.js and the README). contactEmail is shown if a sign-up fails.
--------------------------------------------------------------------------- */
const CONFIG = {
  contactEmail: "meterforge@gmail.com",
};

(function () {
  "use strict";
  document.documentElement.classList.add("js-ready"); // tells early.js that scripts are working

  /* Launch-list forms ----------------------------------------------------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const TIMEOUT_MS = 12000;
  const SUCCESS_TEXT = "Thanks, you are on the list. One email when MeterForge is ready.";

  // The status message lives in its own live region (the consent text next to the button is never touched).
  // Clearing first makes a screen reader announce the same message again on a repeat submit.
  function setNote(note, text, kind) {
    if (!note) return;
    note.classList.remove("is-ok", "is-error");
    note.textContent = "";
    if (!text) return;
    window.setTimeout(function () {
      note.textContent = text;
      if (kind) note.classList.add(kind);
    }, 60);
  }

  // Optional Cloudflare Turnstile: the server says whether it is switched on (GET /api/notify), the
  // widget loads the first time someone touches a form, and nothing happens when it is off.
  let turnstileKey; // undefined = not asked yet, then a Promise of the site key or null
  function getTurnstileKey() {
    if (!turnstileKey) {
      turnstileKey = fetch("/api/notify", { headers: { Accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : {}; })
        .then(function (d) { return (d && d.turnstileSiteKey) || null; })
        .catch(function () { return null; });
    }
    return turnstileKey;
  }
  let turnstileScript;
  function loadTurnstile() {
    if (!turnstileScript) {
      turnstileScript = new Promise(function (resolve, reject) {
        const el = document.createElement("script");
        el.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        el.async = true;
        el.onload = function () { resolve(window.turnstile); };
        el.onerror = function () { reject(new Error("turnstile script")); };
        document.head.appendChild(el);
      });
    }
    return turnstileScript;
  }

  document.querySelectorAll("form[data-notify]").forEach(function (form) {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const note = form.querySelector("[data-note]");
    const trap = form.querySelector('input[name="kx_trap"]');
    const slot = form.querySelector("[data-turnstile]");
    let widgetId = null;
    let token = "";
    let tsRequired = false;

    function startTurnstile() {
      return getTurnstileKey().then(function (key) {
        if (!key || !slot) return;
        tsRequired = true;
        if (widgetId !== null) return;
        return loadTurnstile().then(function (ts) {
          widgetId = ts.render(slot, {
            sitekey: key,
            callback: function (t) { token = t; },
            "expired-callback": function () { token = ""; },
            "error-callback": function () { token = ""; },
          });
        });
      }).catch(function () {});
    }
    form.addEventListener("focusin", startTurnstile, { once: true });

    input.addEventListener("input", function () {
      input.removeAttribute("aria-invalid");
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (button.disabled) return;

      const email = input.value.trim();
      if (!EMAIL_RE.test(email)) {
        input.setAttribute("aria-invalid", "true");
        setNote(note, "Please enter a valid email address.", "is-error");
        input.focus();
        return;
      }

      button.disabled = true;
      const controller = new AbortController();
      const timer = window.setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
      try {
        await startTurnstile();
        if (tsRequired && !token) {
          setNote(note, "Please complete the security check, then press the button again.", "is-error");
          return;
        }
        setNote(note, "Adding you to the list...");
        const res = await fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            email: email,
            source: form.dataset.source || "",
            consent: true,
            kx_trap: trap ? trap.value : "",
            turnstileToken: token,
          }),
        });
        let data = {};
        try { data = await res.json(); } catch (e) {}
        if (res.ok && data.ok) {
          form.reset();
          setNote(note, SUCCESS_TEXT, "is-ok");
        } else if (res.status === 400 && data.error) {
          setNote(note, data.error, "is-error");
        } else if (res.status === 429) {
          setNote(note, "Too many attempts. Please try again in a little while.", "is-error");
        } else {
          throw new Error("HTTP " + res.status);
        }
      } catch (err) {
        setNote(note, "That did not go through. Please try again, or email " + CONFIG.contactEmail + ".", "is-error");
      } finally {
        window.clearTimeout(timer);
        button.disabled = false;
        if (widgetId !== null && window.turnstile) { token = ""; try { window.turnstile.reset(widgetId); } catch (e) {} }
      }
    });
  });

  /* Header border once the page scrolls ----------------------------------- */
  const header = document.querySelector("[data-header]");
  if (header) {
    const onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Mobile menu ------------------------------------------------------------ */
  const toggle = document.querySelector("[data-menu-toggle]");
  const nav = document.querySelector("[data-nav]");
  if (toggle && nav) {
    const root = document.documentElement;
    const wide = window.matchMedia("(min-width: 901px)");
    const label = toggle.querySelector(".sr-only");
    const isOpen = function () { return toggle.getAttribute("aria-expanded") === "true"; };
    const setMenu = function (open, returnFocus) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (label) label.textContent = open ? "Close menu" : "Menu";
      nav.classList.toggle("is-open", open);
      root.classList.toggle("menu-open", open);
      if (!open && returnFocus) toggle.focus();
    };
    toggle.addEventListener("click", function () { setMenu(!isOpen()); });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "Escape") { setMenu(false, true); return; }
      if (e.key === "Tab") {
        // keep Tab inside the open menu: the toggle and the links
        const items = [toggle].concat(Array.prototype.slice.call(nav.querySelectorAll("a")));
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    const onWide = function () { if (wide.matches && isOpen()) setMenu(false); };
    if (wide.addEventListener) wide.addEventListener("change", onWide); else wide.addListener(onWide);
  }

  /* Tap to enlarge ----------------------------------------------------------- */
  const dialogOk = typeof HTMLDialogElement === "function";
  const shots = dialogOk ? document.querySelectorAll("picture > img[data-full]") : [];
  if (shots.length) {
    const lb = document.createElement("dialog");
    lb.className = "lightbox";
    lb.setAttribute("aria-label", "Enlarged screenshot");
    lb.innerHTML =
      '<div class="lb-bar"><p class="lb-hint">Pinch or scroll to look closer. Esc or Close to go back.</p>' +
      '<button type="button" class="lb-close">Close</button></div>' +
      '<div class="lb-scroll" tabindex="0" role="group" aria-label="Screenshot, scrollable"><img class="lb-img" alt=""></div>';
    document.body.appendChild(lb);
    const closeBtn = lb.querySelector(".lb-close");
    const scroller = lb.querySelector(".lb-scroll");
    const big = lb.querySelector(".lb-img");
    const light = window.matchMedia("(prefers-color-scheme: light)");
    const phone = window.matchMedia("(max-width: 640px)");
    const lockPage = function (on) { document.documentElement.classList.toggle("lb-open", on); };
    let opener = null;

    const open = function (btn, img) {
      opener = btn;
      big.src = (light.matches && img.dataset.fullLight) ? img.dataset.fullLight : img.dataset.full;
      big.alt = img.alt;
      scroller.classList.toggle("is-natural", phone.matches);
      lb.showModal();
      lockPage(true);
      scroller.scrollTop = 0;
      scroller.scrollLeft = 0;
      closeBtn.focus();
    };
    lb.addEventListener("close", function () {
      lockPage(false);
      big.removeAttribute("src");
      if (opener) opener.focus();
    });
    closeBtn.addEventListener("click", function () { lb.close(); });
    lb.addEventListener("click", function (e) {
      if (e.target === lb || e.target === scroller) lb.close(); // a tap on the dark area
    });
    lb.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      const items = [closeBtn, scroller];
      const i = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(i + (e.shiftKey ? items.length - 1 : 1)) % items.length].focus();
    });

    shots.forEach(function (img) {
      const pic = img.parentElement;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "zoom";
      btn.setAttribute("aria-label", "Enlarge screenshot: " + img.alt);
      btn.setAttribute("aria-haspopup", "dialog");
      pic.parentNode.insertBefore(btn, pic);
      btn.appendChild(pic);
      btn.addEventListener("click", function () { open(btn, img); });
    });
  }

  /* Scroll reveals --------------------------------------------------------- */
  const items = document.querySelectorAll(".reveal");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("is-visible"); });
    return;
  }
  const io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  items.forEach(function (el) { io.observe(el); });
})();
