# Front-end changes for the "Get notified" backend

Backend: `POST /api/notify` (same origin, so use a relative URL). The backend is live on the
`subscribers` branch preview; apply these to `index.html`, `main.js` and `privacy.html`.

## API

Request: JSON `{ "email": "...", "source": "hero" | "cta", "consent": true, "website": "" }`.
`website` is the hidden honeypot. Always send `consent: true` only when the visible notice
below is shown next to the button (or when a checkbox is ticked).

Responses (JSON):

| Status | Body | Show |
| --- | --- | --- |
| 200 | `{ok:true,status:"added"}` | "Thanks, you are on the list. One email when MeterForge is ready." |
| 200 | `{ok:true,status:"already"}` | "You are already on the list. Nothing more to do." (treat as success) |
| 400 | `{ok:false,error}` | show `error` (invalid email or missing consent) |
| 429 | `{ok:false,error}` | "Too many attempts. Please try again in a little while." |
| 403, 413, 5xx, network error | | "That did not go through. Please try again, or email meterforge@gmail.com." |

## index.html (both forms)

Replace the `_gotcha` honeypot input with `website` and add `data-source`:

```html
<form class="notify-form" data-notify data-source="hero" novalidate>
  ...
  <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
```

Use `data-source="cta"` on the second form. Change the hero note to something like:
"One email when it is ready to download. No spam. By joining you agree to be emailed about MeterForge; see the <a href="privacy.html">privacy policy</a>."
(Consent must be visible near both buttons; the CTA note already links the policy, so add the same agreement wording there.)

## main.js

Remove `notifyEndpoint`, `mailtoFor` and `postNatively` (keep `contactEmail`). Replace the submit
handler body after validation with:

```js
button.disabled = true;
setNote(note, "Adding you to the list...");
try {
  const res = await fetch("/api/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      email: email,
      source: form.dataset.source || "",
      consent: true,
      website: trap ? trap.value : "",
    }),
  });
  let data = {};
  try { data = await res.json(); } catch (e) {}
  if (res.ok && data.ok) {
    form.reset();
    setNote(note, data.status === "already"
      ? "You are already on the list. Nothing more to do."
      : "Thanks, you are on the list. One email when MeterForge is ready.", "is-ok");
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
  button.disabled = false;
}
```

Also drop the early `if (trap && trap.value) return;` (the server handles the honeypot) or keep it; either is fine.
The `<noscript>` mailto fallback stays as is. The API only works on Cloudflare Pages
(meterforge.pages.dev and previews), not on fivestarcam.github.io or `python3 -m http.server`.

## privacy.html ("This website" section)

Replace the notifyEndpoint comment and the launch-list paragraph with:

```html
<p>If you join the launch list, we store your email address, the date and time, and which form you used. We do not store your IP address or browser details with it. The list is kept in a database at Cloudflare. The site owner receives a notification email with each new address. A scrambled (peppered hash) form of the network part of your IP address is kept for 24 hours only to limit repeated sign-ups. See the live privacy.html for the current wording.</p>
```

Also change the sentence "This website is hosted by GitHub Pages ..." to say it is hosted by Cloudflare Pages
once the main site moves there (GitHub Pages remains the host for fivestarcam.github.io until then),
and add the "Last updated" date change.
