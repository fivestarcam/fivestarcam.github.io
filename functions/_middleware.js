// Sends the retired addresses to the production address, keeping the path and query.
// Only these exact hostnames redirect: branch previews (<branch>.meterforge.pages.dev),
// the production host and localhost pass straight through, so previews and /api/notify keep working.
const PRODUCTION = "https://meterforge.app";
const REDIRECT_HOSTS = new Set(["meterforge.pages.dev", "www.meterforge.app"]);

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (REDIRECT_HOSTS.has(url.hostname.toLowerCase())) {
    const safe = context.request.method === "GET" || context.request.method === "HEAD";
    return Response.redirect(PRODUCTION + url.pathname + url.search, safe ? 301 : 308);
  }
  return context.next();
}
