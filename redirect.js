// Old GitHub Pages address → same page on the new Cloudflare site.
// e.g. …github.io/dirghayuastro/course.html?id=basic-astrology → https://dirghayuastro.pages.dev/course.html?id=basic-astrology
(function () {
  var NEW_SITE = "https://dirghayuastro.pages.dev";
  var path = location.pathname.replace(/^\/dirghayuastro/, "") || "/";
  if (path === "/index.html") path = "/";
  location.replace(NEW_SITE + path + location.search + location.hash);
})();
