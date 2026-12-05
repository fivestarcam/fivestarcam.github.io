/* MeterForge site: the launch-list form, the header shadow and the scroll reveals. */

/* ---------------------------------------------------------------------------
   Settings: edit these two lines.

   notifyEndpoint: where the "Get notified" form sends email addresses.
     Leave it empty ("") and the form opens the visitor's email app instead,
     with a message to contactEmail ready to send.
     Examples once you have signed up for a service:
       Formspree:  "https://formspree.io/f/your-form-id"
       Buttondown: "https://buttondown.com/api/emails/embed-subscribe/your-username"
     (The form sends one field called "email". If you switch it on, also update
     the "This website" part of privacy.html to name the service.)

   contactEmail: used for the email fallback.
--------------------------------------------------------------------------- */
const CONFIG = {
  notifyEndpoint: "",
  contactEmail: "fivestarcam@gmail.com",
};

(function () {
  "use strict";

  /* Launch-list forms ----------------------------------------------------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setNote(note, text, kind) {
    if (!note) return;
    note.textContent = text;
    note.classList.remove("is-ok", "is-error");
    if (kind) note.classList.add(kind);
  }

  function mailtoFor(email) {
    const subject = "Notify me when MeterForge launches";
    const body = "Please add " + email + " to the MeterForge launch list.";
    return "mailto:" + CONFIG.contactEmail +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
  }

  // Some services do not answer cross-site requests; fall back to a normal form post in a new tab.
  function postNatively(email) {
    const f = document.createElement("form");
    f.method = "POST";
    f.action = CONFIG.notifyEndpoint;
    f.target = "_blank";
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "email";
    input.value = email;
    f.appendChild(input);
    document.body.appendChild(f);
    f.submit();
    f.remove();
  }

  document.querySelectorAll("form[data-notify]").forEach(function (form) {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const note = form.querySelector("[data-note]");
    const trap = form.querySelector('input[name="_gotcha"]');

    input.addEventListener("input", function () {
      input.removeAttribute("aria-invalid");
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (trap && trap.value) return; // a bot filled the hidden field

      const email = input.value.trim();
      if (!EMAIL_RE.test(email)) {
        input.setAttribute("aria-invalid", "true");
        setNote(note, "Please enter a valid email address.", "is-error");
        input.focus();
        return;
      }

      if (!CONFIG.notifyEndpoint) {
        window.location.href = mailtoFor(email);
        setNote(note, "Your email app should open with a message ready to send. If it does not, email " + CONFIG.contactEmail + ".", "is-ok");
        return;
      }

      button.disabled = true;
      setNote(note, "Adding you to the list...");
      try {
        const data = new FormData();
        data.append("email", email);
        const res = await fetch(CONFIG.notifyEndpoint, {
          method: "POST",
          body: data,
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        form.reset();
        setNote(note, "Thanks, you are on the list. One email when MeterForge is ready.", "is-ok");
      } catch (err) {
        if (err instanceof TypeError) {
          postNatively(email); // network or cross-site refusal: let the browser post it
          form.reset();
          setNote(note, "Thanks. Please confirm in the tab that just opened.", "is-ok");
        } else {
          setNote(note, "That did not go through. Please try again, or email " + CONFIG.contactEmail + ".", "is-error");
        }
      } finally {
        button.disabled = false;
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
