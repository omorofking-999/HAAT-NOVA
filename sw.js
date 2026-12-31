/* ==========================================
   HaatNova - Service Worker
   File: sw.js
========================================== */

const CACHE_NAME = "haatnova-cache-v1";
const OFFLINE_URL = "/offline.html";

/* IMPORTANT APP FILES */
const APP_FILES = [
    "/",
    "/index.html",
    "/style.css",
    "/firebase-config.js",
    "/auth.js",
    "/app.js",
    "/location.js",
    "/cart.js",
    "/orders.js",
    "/tracking.js",
    "/notifications.js",
    "/merchant.js",
    "/manifest.json",
    OFFLINE_URL
];

/* INSTALL SERVICE WORKER */
self.addEventListener("install", event => {

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(APP_FILES);
            })
            .then(() => self.skipWaiting())
    );

});

/* ACTIVATE SERVICE WORKER */
self.addEventListener("activate", event => {

    event.waitUntil(
        caches.keys()
            .then(cacheNames => {

                return Promise.all(
                    cacheNames.map(cacheName => {

                        if (cacheName !== CACHE_NAME) {
                            return caches.delete(cacheName);
                        }

                    })
                );

            })
            .then(() => self.clients.claim())
    );

});

/* FETCH HANDLER */
self.addEventListener("fetch", event => {

    const request = event.request;

    /* Only handle GET requests */
    if (request.method !== "GET") return;

    const url = new URL(request.url);

    /* Do not intercept Firebase or external APIs */
    if (url.origin !== self.location.origin) return;

    /* Navigation Requests */
    if (request.mode === "navigate") {

        event.respondWith(
            fetch(request)
                .then(response => {

                    if (response.ok) {

                        const copy = response.clone();

                        caches.open(CACHE_NAME)
                            .then(cache => {
                                cache.put(request, copy);
                            });
                    }

                    return response;

                })
                .catch(async () => {

                    return await caches.match(request) ||
                           await caches.match("/index.html") ||
                           await caches.match(OFFLINE_URL);

                })
        );

        return;
    }

    /* Static Files */
    event.respondWith(
        caches.match(request)
            .then(cachedResponse => {

                const networkRequest = fetch(request)
                    .then(response => {

                        if (response.ok) {

                            const copy = response.clone();

                            caches.open(CACHE_NAME)
                                .then(cache => {
                                    cache.put(request, copy);
                                });
                        }

                        return response;

                    });

                return cachedResponse || networkRequest;

            })
    );

});

/* PUSH NOTIFICATION */
self.addEventListener("push", event => {

    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch (error) {
        data = {
            title: "HaatNova",
            body: event.data ? event.data.text() : "আপনার জন্য নতুন নোটিফিকেশন এসেছে।"
        };
    }

    const title = data.title || "HaatNova";

    const options = {

        body: data.body || "আপনার অর্ডারের নতুন আপডেট এসেছে।",

        icon: "/icons/icon-192.png",

        badge: "/icons/icon-96.png",

        tag: data.tag || "haatnova-update",

        data: {
            url: data.url || "/",
            orderId: data.orderId || null
        },

        vibrate: [200, 100, 200],

        renotify: false

    };

    event.waitUntil(
        self.registration.showNotification(
            title,
            options
        )
    );

});

/* NOTIFICATION CLICK */
self.addEventListener("notificationclick", event => {

    event.notification.close();

    const targetUrl =
        new URL(
            event.notification.data?.url || "/",
            self.location.origin
        ).href;

    event.waitUntil(

        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(clientList => {

            for (const client of clientList) {

                if (
                    client.url.startsWith(self.location.origin) &&
                    "focus" in client
                ) {

                    client.navigate(targetUrl);

                    return client.focus();

                }
            }

            return self.clients.openWindow(targetUrl);

        })

    );

});

/* NOTIFICATION CLOSE */
self.addEventListener("notificationclose", event => {

    console.log(
        "HaatNova notification closed:",
        event.notification.tag
    );

});

/* SERVICE WORKER MESSAGE */
self.addEventListener("message", event => {

    if (event.data?.action === "SKIP_WAITING") {

        self.skipWaiting();

    }

});

console.log("HaatNova Service Worker Loaded");
