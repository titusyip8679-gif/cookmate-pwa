const CACHE_NAME = "cookmate-pwa-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./pwa-register.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

const PAGES = [
  "1_1","1_2","1_3","1_4","1_5","2_1","2_2","2_3","2_4","2_5",
  "3_1","3_2","3_3","3_4","3_5","3_6","3_7","3_8","3_9","3_10","3_11","3_12","3_13","3_14","3_15",
  "4_1","4_2","4_3","4_4","4_5","4_6","4_7","4_8","4_9","4_10","4_11","4_12","4_13","4_14","4_15","4_45_c",
  "5.0_1","5.0_2","5_1","5_2","5_3","5_4","5_5","5_6","5_7","5_8","26cm","28cm",
  "_1","_2","_3","_4","_5","_6","_7","_8","_9","_10","_11","_12","_13","_14","_15","_16","_17","_18","_19","_20",
  "_21","_22","_23","_24","_25","_26","_27","_28","_29","_30","_31","_32","_33","_34","_35","_36","_37","_38","_39","_40",
  "_41","_42","_43","_44","_45","_46","_47"
];

PAGES.forEach(function (page) {
  APP_SHELL.push("./" + page + "/code.html");
});

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.allSettled(APP_SHELL.map(function (url) {
        return cache.add(new URL(url, self.registration.scope).href).catch(function () {});
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key !== CACHE_NAME;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (event.request.destination === "document" ||
      url.hostname === "fonts.googleapis.com" ||
      url.hostname === "fonts.gstatic.com" ||
      url.hostname === "cdn.tailwindcss.com" ||
      url.hostname.includes("lh3.googleusercontent.com")) {
    event.respondWith(
      caches.match(event.request).then(function (cached) {
        const network = fetch(event.request).then(function (response) {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(event.request, copy);
            });
          }
          return response;
        }).catch(function () {
          return cached;
        });
        return cached || network;
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request).then(function (response) {
        if (response && response.ok && url.origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return response;
      });
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(new URL("index.html", self.registration.scope).href);
    })
  );
});
