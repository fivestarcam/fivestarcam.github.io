/* MeterForge site: runs first in <head> on every page (kept tiny on purpose).
   1. Marks the page as scripted so the scroll reveals can start hidden.
   2. Sends visitors from a retired address to the real site. Only the hostnames
      in OLD_HOSTS are redirected, so the live site and every preview stay put.
      tools/set-base-url.py keeps SITE in step with the canonical address. */
(function () {
  var SITE = "https://meterforge.pages.dev";
  var OLD_HOSTS = ["fivestarcam.github.io"];
  document.documentElement.classList.add("js");
  if (OLD_HOSTS.indexOf(location.hostname) !== -1) {
    location.replace(SITE + location.pathname.replace(/index\.html$/, "") + location.search + location.hash);
  }
})();
