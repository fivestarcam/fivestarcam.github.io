// meterforge-mailer: a tiny Worker whose only job is to email the site owner.
// Cloudflare Pages Functions cannot use the send_email binding directly, so functions/api/notify.js
// calls this Worker through a service binding (MAILER). It has no public address (workers_dev = false),
// so only the Pages project can reach it. It can only ever send to the one verified address
// in its send_email binding (destination_address, set by the deploy workflow from NOTIFY_TO).
import { EmailMessage } from "cloudflare:email";

const FROM = "notify@meterforge.app";

// Plain ASCII only, no line breaks: keeps the headers safe whatever the caller sends.
const clean = (s, max) => String(s ?? "").replace(/[^\x20-\x7e]+/g, " ").trim().slice(0, max);

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    if (!env.EMAIL || !env.NOTIFY_TO) return new Response("Not configured", { status: 500 });

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response("Bad request", { status: 400 });
    }
    const subject = clean(body.subject, 200) || "MeterForge notification";
    const lines = String(body.text ?? "").split(/\r?\n/).map((l) => clean(l, 500)).slice(0, 40);

    const raw = [
      `From: MeterForge <${FROM}>`,
      `To: ${env.NOTIFY_TO}`,
      `Subject: ${subject}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${crypto.randomUUID()}@meterforge.app>`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=us-ascii",
      "Content-Transfer-Encoding: 7bit",
      "",
      ...lines,
      "",
    ].join("\r\n");

    try {
      await env.EMAIL.send(new EmailMessage(FROM, env.NOTIFY_TO, raw));
      return new Response("sent");
    } catch (err) {
      console.error("mailer failed", err && err.message);
      return new Response("Send failed: " + clean(err && err.message, 200), { status: 502 });
    }
  },
};
