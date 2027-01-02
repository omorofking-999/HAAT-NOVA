/* ==========================================
   HaatNova - Panel Helpers & Role Guard
   File: panels.js
========================================== */

window.HNPanel = (function () {
  "use strict";

  function $id(id) { return document.getElementById(id); }

  function msg(id, text) {
    const el = $id(id);
    if (el) el.textContent = text || "";
  }

  function toast(text) {
    let el = $id("p-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "p-toast";
      el.style.cssText =
        "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);" +
        "background:#173d2e;color:#fff;padding:10px 16px;border-radius:12px;" +
        "z-index:99;font-size:12px;max-width:90%;text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.style.display = "none"; }, 2400);
  }

  function requireAuth(role) {
    return new Promise(resolve => {
      if (!window.auth) { resolve(null); return; }

      const unsub = window.auth.onAuthStateChanged(async user => {
        unsub();
        if (!user) { resolve(null); return; }

        if (!role) { resolve(user); return; }

        try {
          const snap = await window.db.collection("users").doc(user.uid).get();
          const data = snap.exists ? snap.data() : {};
          const actualRole = data.role || "customer";

          if (actualRole === role) {
            resolve(user);
          } else {
            resolve({ __wrongRole: true, email: user.email, actualRole });
          }
        } catch (e) {
          resolve({ __wrongRole: true, email: user.email, actualRole: "error" });
        }
      });
    });
  }

  return { $id, msg, toast, requireAuth };
})();
