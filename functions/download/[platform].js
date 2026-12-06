// /download/mac, /download/windows, /download/windows-zip: always the newest published MeterForge.
// Reads the public stable update feed on dl.meterforge.app (written by the app repo's tools/publish.sh) and redirects
// to that version's file, so a download link shared once keeps giving people the latest version.
// The feed's signature is not checked here: the redirect only ever points at a file on dl.meterforge.app, and the
// app checks every update it installs.

const FEED = "https://dl.meterforge.app/updates/%s/stable.json";
const FILES = {
  mac: { feed: "mac", kind: "dmg" },
  windows: { feed: "windows", kind: "installer" },
  "windows-zip": { feed: "windows", kind: "portable" },
};
const ALLOWED = "https://dl.meterforge.app/releases/";

export async function onRequestGet({ params }) {
  const want = FILES[String(params.platform || "").toLowerCase()];
  if (!want) return Response.redirect("https://meterforge.app/", 302);
  try {
    const r = await fetch(FEED.replace("%s", want.feed), { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!r.ok) throw new Error("feed " + r.status);
    const feed = await r.json();
    const payload = JSON.parse(atob(String(feed.payload || "")));
    const files = (payload && payload.latest && payload.latest.files) || [];
    const file = files.find((f) => f && f.kind === want.kind) || (want.kind === "portable" ? null : files[0]);
    const url = file && String(file.url || "");
    if (!url.startsWith(ALLOWED) || url.includes("..")) throw new Error("no file");
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "no-store" },
    });
  } catch (e) {
    return Response.redirect("https://meterforge.app/", 302);
  }
}

export const onRequestHead = onRequestGet;
