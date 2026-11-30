// Password-reset emails land on /admin/reset; hand the one-time token to the admin app.
location.replace("/admin/" + location.search + location.hash);
