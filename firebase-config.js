/* ==========================================
   HaatNova - Firebase Configuration
   File: firebase-config.js
   Uses v8 compat SDK so existing modules work
========================================== */

const firebaseConfig = {
  apiKey: "AIzaSyCqNs204Ymtl54ThlLqoidvQb59hpOrLUo",
  authDomain: "haat-nova.firebaseapp.com",
  projectId: "haat-nova",
  storageBucket: "haat-nova.firebasestorage.app",
  messagingSenderId: "791094980665",
  appId: "1:791094980665:web:861c00cda787a681155de8"
};

/* Initialize Firebase (v8 compat) */
if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  window.db = firebase.firestore();
  window.auth = firebase.auth();

  // Offline persistence (ঐচ্ছিক, ভালো UX)
  window.db.enablePersistence({ synchronizeTabs: true })
    .catch(err => {
      if (err.code === "failed-precondition") {
        console.warn("[HaatNova] Firestore persistence: multiple tabs open");
      } else if (err.code === "unimplemented") {
        console.warn("[HaatNova] Firestore persistence: browser not supported");
      }
    });

  console.log("[HaatNova] Firebase initialized");
} else {
  console.error("[HaatNova] Firebase SDK not loaded — check script tags in HTML");
}
