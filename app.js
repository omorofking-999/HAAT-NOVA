/* =====================================
   HAATNOVA - MAIN APPLICATION
   File: app.js
   Connected with cart.js, location.js, Firebase
===================================== */

const $ = (id) => document.getElementById(id);

let activeCat = "সব";

const shops = [
  {id:1,name:"নওরোজ বিরিয়ানি হাউস",cat:"Food",desc:"বিরিয়ানি • বাংলা খাবার",rating:"4.8",time:"২৫–৩৫ মিনিট",fee:30,emoji:"🍛",img:"https://images.unsplash.com/photo-1563379091339-03246963d96c?w=700"},
  {id:2,name:"Green Basket Grocery",cat:"Grocery",desc:"ফল • সবজি • নিত্যপণ্য",rating:"4.7",time:"২০–৩০ মিনিট",fee:25,emoji:"🥬",img:"https://images.unsplash.com/photo-1542838132-92c53300491e?w=700"},
  {id:3,name:"Urban Style",cat:"Fashion",desc:"পোশাক • লাইফস্টাইল",rating:"4.6",time:"আজ/আগামীকাল",fee:50,emoji:"👕",img:"https://images.unsplash.com/photo-1483985988355-763728e1935b?w=700"},
  {id:4,name:"Daily Fresh Bakery",cat:"Food",desc:"বেকারি • কেক • স্ন্যাকস",rating:"4.9",time:"২০–৩০ মিনিট",fee:25,emoji:"🥐",img:"https://images.unsplash.com/photo-1509440159596-0249088772ff?w=700"},
  {id:5,name:"Nova Electronics",cat:"Electronics",desc:"গ্যাজেট • এক্সেসরিজ",rating:"4.5",time:"১–২ দিন",fee:60,emoji:"🎧",img:"https://images.unsplash.com/photo-1498049794561-7780e7231661?w=700"},
  {id:6,name:"সবুজ বাজার",cat:"Grocery",desc:"তাজা বাজার • ডিম • দুধ",rating:"4.7",time:"২৫–৪০ মিনিট",fee:30,emoji:"🥚",img:"https://images.unsplash.com/photo-1540420773420-3366772f4999?w=700"}
];

const products = [
  {id:1,name:"চিকেন বিরিয়ানি",shop:"নওরোজ বিরিয়ানি হাউস",price:180,emoji:"🍛",cat:"Food"},
  {id:2,name:"তাজা আপেল (১ কেজি)",shop:"Green Basket Grocery",price:220,emoji:"🍎",cat:"Grocery"},
  {id:3,name:"ক্লাসিক টি-শার্ট",shop:"Urban Style",price:450,emoji:"👕",cat:"Fashion"},
  {id:4,name:"বাটার ক্রসোঁ",shop:"Daily Fresh Bakery",price:90,emoji:"🥐",cat:"Food"},
  {id:5,name:"ওয়্যারলেস ইয়ারবাড",shop:"Nova Electronics",price:1290,emoji:"🎧",cat:"Electronics"},
  {id:6,name:"তাজা সবজি প্যাক",shop:"সবুজ বাজার",price:150,emoji:"🥦",cat:"Grocery"},
  {id:7,name:"চকলেট কেক",shop:"Daily Fresh Bakery",price:550,emoji:"🍰",cat:"Food"},
  {id:8,name:"দুধ (১ লিটার)",shop:"সবুজ বাজার",price:90,emoji:"🥛",cat:"Grocery"}
];

/* ---------- CART ---------- */

function getCart() {
  if (window.HaatNovaCart) return window.HaatNovaCart.getCart();
  try { return JSON.parse(localStorage.getItem("haatnova_cart") || "[]"); }
  catch { return []; }
}

function updateCartCount() {
  const count = $("cartCount");
  const total = window.HaatNovaCart
    ? window.HaatNovaCart.getCartCount()
    : getCart().reduce((sum, item) => sum + Number(item.qty || item.quantity || 0), 0);
  if (count) count.textContent = total;
}

function addCart(productId) {
  const product = products.find(p => p.id === productId);
  if (!product) return;

  if (window.HaatNovaCart) {
    window.HaatNovaCart.addProduct({ ...product, qty: 1 });
  } else {
    const items = getCart();
    const existing = items.find(p => p.id === productId);
    if (existing) existing.qty = Number(existing.qty || 0) + 1;
    else items.push({ ...product, qty: 1 });
    localStorage.setItem("haatnova_cart", JSON.stringify(items));
    updateCartCount();
  }

  toast("পণ্যটি কার্টে যোগ হয়েছে");
}

function removeCart(productId) {
  if (window.HaatNovaCart) {
    const item = window.HaatNovaCart.getCart().find(p => String(p.id) === String(productId));
    if (!item) return;
    window.HaatNovaCart.changeQuantity(productId, Number(item.qty || 0) - 1);
  } else {
    const items = getCart();
    const item = items.find(p => p.id === productId);
    if (!item) return;
    item.qty -= 1;
    localStorage.setItem(
      "haatnova_cart",
      JSON.stringify(items.filter(p => p.qty > 0))
    );
    updateCartCount();
  }
  openCart();
}

function openCart() {
  const items = getCart();
  const total = window.HaatNovaCart
    ? window.HaatNovaCart.getCartTotal()
    : items.reduce((sum, p) => sum + p.price * (p.qty || p.quantity || 0), 0);

  showModal("আপনার কার্ট",
    items.length
      ? `
        ${items.map(p => `
          <div class="cart-line">
            <span>${p.emoji || "🛍️"} ${p.name} × ${p.qty || p.quantity || 0}</span>
            <b>
              ৳${p.price * (p.qty || p.quantity || 0)}
              <button class="open-shop" onclick="removeCart(${p.id})">−</button>
              <button class="open-shop" onclick="addCart(${p.id});openCart()">+</button>
            </b>
          </div>
        `).join("")}
        <div class="cart-line">
          <b>মোট</b>
          <b>৳${total}</b>
        </div>
        <button class="modal-action" onclick="checkout()">অর্ডার করতে এগিয়ে যান</button>
      `
      : '<div class="empty">🛒<br>আপনার কার্ট এখনো খালি।</div>'
  );
}

/* ---------- SEARCH & CATEGORY ---------- */

function getSearch() {
  return $("searchInput")?.value.trim().toLowerCase() || "";
}

function renderShops() {
  const grid = $("shopGrid");
  if (!grid) return;

  const q = getSearch();

  const list = shops.filter(shop =>
    (activeCat === "সব" || shop.cat === activeCat) &&
    (!q || `${shop.name} ${shop.desc} ${shop.cat}`.toLowerCase().includes(q))
  );

  grid.innerHTML = list.length
    ? list.map(shop => `
      <article class="shop">
        <div class="shop-photo">
          <img src="${shop.img}" alt="${shop.name}" loading="lazy"
            onerror="this.onerror=null;this.style.display='none';this.parentElement.insertAdjacentHTML('afterbegin','<div style=&quot;display:grid;place-items:center;height:100%;font-size:65px&quot;>${shop.emoji}</div>')">
          <span class="shop-badge">${shop.cat}</span>
        </div>
        <div class="shop-body">
          <div class="shop-title">
            <div>
              <h3>${shop.name}</h3>
              <div class="shop-meta">${shop.desc}</div>
            </div>
            <span class="rating">★ ${shop.rating}</span>
          </div>
          <div class="shop-foot">
            <span>⏱ ${shop.time} · ডেলিভারি ৳${shop.fee}</span>
            <button class="open-shop" onclick="openShop(${shop.id})">দোকান দেখুন</button>
          </div>
        </div>
      </article>
    `).join("")
    : '<p class="empty">এই ক্যাটাগরিতে কোনো দোকান পাওয়া যায়নি।</p>';
}

function renderProducts() {
  const grid = $("productGrid");
  if (!grid) return;

  const q = getSearch();

  const list = products.filter(product =>
    (activeCat === "সব" || product.cat === activeCat) &&
    (!q || `${product.name} ${product.shop}`.toLowerCase().includes(q))
  );

  grid.innerHTML = list.length
    ? list.map(product => `
      <article class="product">
        <div class="product-img">${product.emoji}</div>
        <div class="product-info">
          <h3>${product.name}</h3>
          <small>${product.shop}</small>
          <div class="price-row">
            <span class="price">৳${product.price}</span>
            <button class="add" onclick="addCart(${product.id})">+</button>
          </div>
        </div>
      </article>
    `).join("")
    : '<p class="empty">কোনো পণ্য পাওয়া যায়নি।</p>';
}

function setCategory(category) {
  activeCat = category;

  document.querySelectorAll(".cat").forEach(button =>
    button.classList.toggle("active", button.dataset.cat === category)
  );

  document.querySelectorAll(".chip").forEach(button =>
    button.classList.toggle("active", button.dataset.filter === category)
  );

  renderShops();
  renderProducts();
}

/* ---------- SHOP DETAILS ---------- */

function openShop(id) {
  const shop = shops.find(s => s.id === id);
  if (!shop) return;

  const items = products.filter(p => p.shop === shop.name);

  showModal(shop.name, `
    <p>${shop.desc} · ★ ${shop.rating}<br>
    ডেলিভারি সময়: ${shop.time} · ৳${shop.fee}</p>
    <h4>দোকানের পণ্য</h4>
    ${
      items.length
        ? items.map(p => `
          <div class="cart-line">
            <span>${p.emoji} ${p.name}</span>
            <b>৳${p.price}
              <button class="open-shop" onclick="addCart(${p.id})">যোগ</button>
            </b>
          </div>
        `).join("")
        : "<p>এখনো কোনো পণ্য যোগ করা হয়নি।</p>"
    }
  `);
}

/* ---------- MODAL ---------- */

function showModal(title, html) {
  $("modalTitle").textContent = title;
  $("modalContent").innerHTML = html;
  $("modalOverlay").classList.add("show");
}

function closeModal() {
  $("modalOverlay").classList.remove("show");
}

/* ---------- LOGIN (Google + Email/Password) ---------- */

function openLogin() {
  const user = window.auth?.currentUser;

  if (user) {
    showModal("আপনার অ্যাকাউন্ট", `
      <p><b>লগইন করা আছে:</b><br>${user.email || user.displayName || user.uid}</p>
      <button class="modal-action" onclick="window.auth.signOut().then(()=>{closeModal();toast('লগআউট হয়েছে')})">লগআউট</button>
    `);
    return;
  }

  showModal("লগইন / সাইনআপ", `
    <p>Google অথবা ইমেইল দিয়ে প্রবেশ করুন।</p>

    <button id="googleLoginBtn" class="modal-action" style="background:#fff;color:#17211d;border:1px solid #e8eeeb;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:12px">
      <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" style="height:18px">
      Google দিয়ে চালিয়ে যান
    </button>

    <div style="text-align:center;color:#718078;font-size:11px;margin:8px 0">অথবা</div>

    <input id="loginEmail" type="email" placeholder="ইমেইল">
    <input id="loginPassword" type="password" placeholder="পাসওয়ার্ড">
    <button class="modal-action" onclick="emailLogin()">লগইন করুন</button>
    <button class="modal-action" style="background:#eaf7f0;color:#087f5b;margin-top:8px" onclick="emailRegister()">নতুন অ্যাকাউন্ট তৈরি করুন</button>
    <p style="font-size:11px;text-align:center;margin-top:10px;color:#718078">লগইনের পর আপনি অর্ডার করতে পারবেন</p>
  `);

  $("googleLoginBtn")?.addEventListener("click", googleLogin);
}

async function googleLogin() {
  if (!window.auth) { toast("Firebase Auth লোড হয়নি"); return; }
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await window.auth.signInWithPopup(provider);
    const user = result.user;

    if (window.db) {
      await window.db.collection("users").doc(user.uid).set({
        email: user.email || "",
        name: user.displayName || "",
        photo: user.photoURL || "",
        role: "customer",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    closeModal();
    toast("স্বাগতম, " + (user.displayName || user.email));
  } catch (e) {
    toast(e.message || "Google লগইন ব্যর্থ");
  }
}

async function emailLogin() {
  const email = $("loginEmail")?.value.trim();
  const password = $("loginPassword")?.value;
  if (!email || !password) { toast("ইমেইল ও পাসওয়ার্ড দিন"); return; }
  if (!window.auth) { toast("Firebase Auth লোড হয়নি"); return; }

  try {
    const cred = await window.auth.signInWithEmailAndPassword(email, password);
    const user = cred.user;

    if (window.db) {
      await window.db.collection("users").doc(user.uid).set({
        email: user.email,
        role: "customer",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }

    closeModal();
    toast("লগইন সফল");
  } catch (e) {
    toast(e.message || "লগইন ব্যর্থ");
  }
}

async function emailRegister() {
  const email = $("loginEmail")?.value.trim();
  const password = $("loginPassword")?.value;
  if (!email || !password) { toast("ইমেইল ও পাসওয়ার্ড দিন"); return; }
  if (password.length < 6) { toast("পাসওয়ার্ড কমপক্ষে ৬ অক্ষর"); return; }
  if (!window.auth) { toast("Firebase Auth লোড হয়নি"); return; }

  try {
    const cred = await window.auth.createUserWithEmailAndPassword(email, password);
    const user = cred.user;

    if (window.db) {
      await window.db.collection("users").doc(user.uid).set({
        email: user.email,
        role: "customer",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }

    closeModal();
    toast("অ্যাকাউন্ট তৈরি হয়েছে — স্বাগতম!");
  } catch (e) {
    toast(e.message || "রেজিস্ট্রেশন ব্যর্থ");
  }
}

/* ---------- CHECKOUT (Dynamic + Premium Payment Popup) ---------- */

async function loadEnabledPaymentMethods() {
  if (!window.db) return [];
  const snap = await window.db.collection("paymentMethods").get();
  const list = [];
  snap.forEach(doc => {
    const d = doc.data();
    if (d.enabled) list.push({ id: doc.id, ...d });
  });
  list.sort((a, b) => (a.order || 0) - (b.order || 0));
  return list;
}

async function checkout() {
  const loc = window.HNLocation?.getLocation();

  if (!loc || !loc.address) {
    showModal("ঠিকানা প্রয়োজন", `
      <p>অর্ডার করতে আগে ডেলিভারি ঠিকানা দিতে হবে।</p>
      <button class="modal-action" onclick="openLocation()">ঠিকানা দিন</button>
    `);
    return;
  }

  const methods = await loadEnabledPaymentMethods();

  if (!methods.length) {
    showModal("পেমেন্ট মেথড নেই", `<p>বর্তমানে কোনো পেমেন্ট মেথড চালু নেই। অ্যাডমিন প্যানেল থেকে যোগ করুন।</p>`);
    return;
  }

  const items = window.HaatNovaCart ? window.HaatNovaCart.getCart() : [];
  const total = window.HaatNovaCart
    ? window.HaatNovaCart.getCartTotal()
    : items.reduce((s, p) => s + p.price * (p.qty || p.quantity || 0), 0);

  const deliveryCharge = 30;
  const grandTotal = total + deliveryCharge;

  showModal("চেকআউট", `
    <div class="co-wrap">
      <div class="co-address">
        <small>ডেলিভারি ঠিকানা</small>
        <div>${loc.address}</div>
      </div>

      <div class="co-summary">
        <div class="co-row"><span>সাবটোটাল</span><span>৳${total}</span></div>
        <div class="co-row"><span>ডেলিভারি চার্জ</span><span>৳${deliveryCharge}</span></div>
        <div class="co-row total"><span>মোট</span><span>৳${grandTotal}</span></div>
      </div>

      <h4 class="co-title">পেমেন্ট মেথড বেছে নিন</h4>

      <div class="co-payments" id="coPayments">
        ${methods.map((m, idx) => `
          <label class="co-pay ${idx === 0 ? "active" : ""}">
            <input type="radio" name="paymethod" value="${m.id}" ${idx === 0 ? "checked" : ""}>
            <span class="co-pay-icon">
              ${m.icon
                ? `<img src="${m.icon}" alt="${m.name}">`
                : `<span class="co-cash">৳</span>`}
            </span>
            <span class="co-pay-text">
              <b>${m.name}</b>
              ${m.subtitle ? `<small>${m.subtitle}</small>` : ""}
            </span>
            <span class="co-pay-check">✓</span>
          </label>
        `).join("")}
      </div>

      <button class="modal-action" onclick="placeOrderFromCheckout()">অর্ডার নিশ্চিত করুন · ৳${grandTotal}</button>
      <p style="font-size:11px;text-align:center;margin-top:8px;">অর্ডার নিশ্চিত করতে লগইন থাকা প্রয়োজন</p>
    </div>
  `);

  document.querySelectorAll(".co-pay").forEach(label => {
    label.addEventListener("click", () => {
      document.querySelectorAll(".co-pay").forEach(l => l.classList.remove("active"));
      label.classList.add("active");
    });
  });
}

async function placeOrderFromCheckout() {
  const selected = document.querySelector('input[name="paymethod"]:checked');
  const paymentMethod = selected ? selected.value : null;

  if (!paymentMethod) {
    toast("পেমেন্ট মেথড বেছে নিন");
    return;
  }

  if (!window.HaatNovaOrders || !window.HaatNovaCart) {
    showModal("অর্ডার ব্যর্থ", `<p>Orders বা Cart সিস্টেম লোড হয়নি।</p>`);
    return;
  }

  const cartItems = window.HaatNovaCart.getCart();
  if (!cartItems.length) {
    showModal("কার্ট খালি", `<p>আপনার কার্টে কোনো পণ্য নেই।</p>`);
    return;
  }

  const user = window.auth?.currentUser;
  if (!user) {
    showModal("লগইন প্রয়োজন", `
      <p>অর্ডার নিশ্চিত করার জন্য লগইন করুন।</p>
      <button class="modal-action" onclick="openLogin()">লগইন করুন</button>
    `);
    return;
  }

  const loc = window.HNLocation?.getLocation() || {};

  try {
    const res = await window.HaatNovaOrders.placeOrder({
      items: cartItems,
      address: {
        fullAddress: loc.address || "",
        area: loc.area || "",
        city: loc.city || "",
        latitude: loc.latitude || null,
        longitude: loc.longitude || null
      },
      paymentMethod,
      deliveryCharge: 30
    });

    showModal("অর্ডার সফল হয়েছে 🎉", `
      <p>আপনার অর্ডার নম্বর: <b>${res.orderNumber}</b></p>
      <p>মোট মূল্য: <b>৳${res.total}</b></p>
      <p>পেমেন্ট মেথড: <b>${paymentMethod}</b></p>
      <p>অর্ডার ট্র্যাক করতে "অর্ডার ট্র্যাক করুন" মেনু ব্যবহার করুন।</p>
    `);

    if (typeof updateCartCount === "function") updateCartCount();
  } catch (err) {
    showModal("অর্ডার ব্যর্থ", `<p>${err.message || "অর্ডার করা যায়নি"}</p>`);
  }
}

/* ---------- MERCHANT ---------- */

function openMerchant() {
  showModal("মার্চেন্ট আবেদন", `
    <p>আপনার দোকান HaatNova-তে যুক্ত করার জন্য তথ্য দিন।</p>
    <input id="merchantShop" placeholder="দোকানের নাম">
    <input id="merchantOwner" placeholder="মালিকের নাম">
    <input id="merchantPhone" type="tel" placeholder="মোবাইল নম্বর">
    <input id="merchantAddress" placeholder="দোকানের ঠিকানা">
    <button class="modal-action" onclick="toast('মার্চেন্ট Backend সংযুক্ত হলে আবেদন জমা হবে')">
      আবেদন জমা দিন
    </button>
  `);
}

/* ---------- LOCATION ---------- */

function openLocation() {
  showModal("ডেলিভারি লোকেশন", `
    <p>আপনার ডেলিভারি ঠিকানা লিখুন।</p>
    <input id="areaInput" placeholder="এলাকা / ঠিকানা লিখুন">
    <button class="modal-action" onclick="saveAreaFromModal()">লোকেশন সেট করুন</button>
    <button class="modal-action" style="margin-top:8px" onclick="window.HNLocation.getGPSLocation()">
      📍 বর্তমান GPS লোকেশন
    </button>
  `);
}

function saveAreaFromModal() {
  const input = $("areaInput");
  const value = input?.value.trim();
  if (!value) { toast("আপনার এলাকার নাম লিখুন"); return; }
  if (window.HNLocation) {
    window.HNLocation.setManualLocation(value);
  } else {
    localStorage.setItem("haatnova_location", value);
    $("locationText").textContent = "📍 " + value + " ⌄";
  }
  closeModal();
}

/* ---------- ORDER TRACKING ---------- */

function openTracking() {
  showModal("অর্ডার ট্র্যাকিং", `
    <p>আপনার অর্ডার আইডি লিখুন।</p>
    <input id="trackingId" placeholder="অর্ডার আইডি">
    <button class="modal-action" onclick="toast('অর্ডার Tracking Backend সংযুক্ত হলে চালু হবে')">
      ট্র্যাক করুন
    </button>
  `);
}

/* ---------- HELP LINE (WhatsApp / Telegram / Call / Email) ---------- */

const HELP_CONTACT = {
  whatsapp: "8801601315117",              // WhatsApp (দেশ কোড ৮৮০ সহ)
  telegram: "omorofking999",              // Telegram username (@ ছাড়া)
  phone: "+8801601315117",                // সরাসরি কল
  email: "omorofking@gmail.com"           // ইমেইল
};

function openHelp() {
  showModal("সাহায্য নিন", `
    <p>আপনার সমস্যা আমাদের জানান — নিচের যেকোনো মাধ্যমে সরাসরি যোগাযোগ করুন:</p>

    <div style="display:grid;gap:10px;margin-top:12px">

      <a class="help-option" href="https://wa.me/${HELP_CONTACT.whatsapp}?text=${encodeURIComponent("আসসালামু আলাইকুম, HaatNova-তে আমার একটি সমস্যা হয়েছে:")}" target="_blank" rel="noopener">
        <span class="help-ico" style="background:#25D366">🟢</span>
        <span><b>WhatsApp</b><br><small>${HELP_CONTACT.phone}</small></span>
      </a>

      <a class="help-option" href="https://t.me/${HELP_CONTACT.telegram}" target="_blank" rel="noopener">
        <span class="help-ico" style="background:#229ED9">✈️</span>
        <span><b>Telegram</b><br><small>@${HELP_CONTACT.telegram}</small></span>
      </a>

      <a class="help-option" href="tel:${HELP_CONTACT.phone}">
        <span class="help-ico" style="background:#087f5b">📞</span>
        <span><b>সরাসরি কল</b><br><small>${HELP_CONTACT.phone}</small></span>
      </a>

      <a class="help-option" href="mailto:${HELP_CONTACT.email}?subject=${encodeURIComponent("HaatNova সহায়তা")}">
        <span class="help-ico" style="background:#718078">✉️</span>
        <span><b>ইমেইল</b><br><small>${HELP_CONTACT.email}</small></span>
      </a>

    </div>
  `);
}

/* ---------- TOAST ---------- */

let toastTimer;

function toast(message) {
  let element = $("toast");

  if (!element) {
    element = document.createElement("div");
    element.id = "toast";

    element.style.cssText = `
      position:fixed;
      bottom:85px;
      left:50%;
      transform:translateX(-50%);
      background:#173d2e;
      color:white;
      padding:11px 17px;
      border-radius:12px;
      z-index:90;
      font-size:12px;
      box-shadow:0 8px 25px #0002;
      max-width:90%;
      text-align:center;
    `;

    document.body.appendChild(element);
  }

  element.textContent = message;
  element.style.display = "block";

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.style.display = "none";
  }, 2500);
}

/* ---------- PWA INSTALL SYSTEM ---------- */

let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  showInstallBanner();
});

function showInstallBanner() {
  if ($("haatnovaInstallBanner")) return;

  const banner = document.createElement("div");
  banner.id = "haatnovaInstallBanner";
  banner.innerHTML = `
    <img src="logo.png" alt="HaatNova" style="height:42px;width:42px;object-fit:contain;border-radius:10px;">
    <div style="flex:1">
      <b style="font-size:13px">HaatNova অ্যাপ ইনস্টল করুন</b><br>
      <small style="font-size:11px;color:#718078">মোবাইলের হোম স্ক্রিনে যোগ করুন, দ্রুত অ্যাক্সেস পান</small>
    </div>
    <button id="installBtn" style="background:#087f5b;color:#fff;border:0;border-radius:10px;padding:8px 12px;font-weight:800;font-size:12px">ইনস্টল</button>
    <button id="installClose" style="background:none;border:0;font-size:18px;color:#888;cursor:pointer">×</button>
  `;

  banner.style.cssText = `
    position:fixed; bottom:80px; left:50%; transform:translateX(-50%);
    width:calc(100% - 24px); max-width:420px; background:#fff;
    border:1px solid #e8eeeb; border-radius:16px; padding:10px 12px;
    display:flex; align-items:center; gap:10px;
    box-shadow:0 12px 35px rgba(18,56,39,.18); z-index:80;
  `;

  document.body.appendChild(banner);

  $("installBtn").onclick = async () => {
    if (!deferredInstallPrompt) {
      toast("এই ব্রাউজারে ইনস্টল সাপোর্ট নেই");
      banner.remove();
      return;
    }
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === "accepted") {
      toast("অ্যাপ ইনস্টল হয়েছে 🎉");
    }
    deferredInstallPrompt = null;
    banner.remove();
  };

  $("installClose").onclick = () => banner.remove();
}

function manualInstallHint() {
  const ua = navigator.userAgent || "";
  const isiOS = /iPhone|iPad|iPod/i.test(ua);
  if (isiOS) {
    showModal("অ্যাপ ইনস্টল করুন", `
      <p>iPhone-এ ইনস্টল করতে:</p>
      <p>১. নিচের শেয়ার বাটনে (□↑) চাপুন।<br>
      ২. "Add to Home Screen" বেছে নিন।<br>
      ৩. "Add" চাপুন।</p>
    `);
  } else {
    showModal("অ্যাপ ইনস্টল করুন", `
      <p>ব্রাউজারের মেনু (⋮) খুলে <b>"Install app"</b> বা <b>"Add to Home screen"</b> বেছে নিন।</p>
    `);
  }
}

window.installHaatNovaApp = () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
  } else {
    manualInstallHint();
  }
};

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(err => {
      console.warn("SW registration failed:", err);
    });
  });
}

/* ---------- EVENT LISTENERS ---------- */

function initializeApp() {

  $("searchInput")?.addEventListener("input", () => {
    renderShops();
    renderProducts();
  });

  document.querySelectorAll(".cat").forEach(button => {
    button.addEventListener("click", () => setCategory(button.dataset.cat));
  });

  document.querySelectorAll(".chip").forEach(button => {
    button.addEventListener("click", () => setCategory(button.dataset.filter));
  });

  $("cartBtn")?.addEventListener("click", openCart);
  $("bottomCart")?.addEventListener("click", openCart);

  $("loginBtn")?.addEventListener("click", openLogin);
  $("bottomAccount")?.addEventListener("click", openLogin);

  $("merchantBtn")?.addEventListener("click", openMerchant);

  $("footerMerchant")?.addEventListener("click", event => {
    event.preventDefault();
    openMerchant();
  });

  $("locationBtn")?.addEventListener("click", openLocation);

  $("trackBtn")?.addEventListener("click", event => {
    event.preventDefault();
    openTracking();
  });

  // Help line listeners
  $("helpFloatBtn")?.addEventListener("click", openHelp);
  $("helpLink")?.addEventListener("click", (e) => { e.preventDefault(); openHelp(); });

  $("closeModal")?.addEventListener("click", closeModal);

  $("modalOverlay")?.addEventListener("click", event => {
    if (event.target.id === "modalOverlay") closeModal();
  });

  if (window.HNLocation) {
    window.HNLocation.init();
  } else {
    const savedLocation = localStorage.getItem("haatnova_location");
    if (savedLocation && $("locationText")) {
      try {
        const parsed = JSON.parse(savedLocation);
        $("locationText").textContent = "📍 " + (parsed.address || savedLocation) + " ⌄";
      } catch {
        $("locationText").textContent = "📍 " + savedLocation + " ⌄";
      }
    }
  }

  // PWA install link
  const installWrap = document.querySelector("#footerMerchant")?.parentElement;
  if (installWrap && !installWrap.querySelector(".install-app-link")) {
    const installLink = document.createElement("a");
    installLink.href = "#";
    installLink.className = "install-app-link";
    installLink.textContent = "📲 অ্যাপ ইনস্টল করুন";
    installLink.onclick = (e) => { e.preventDefault(); window.installHaatNovaApp(); };
    installWrap.appendChild(installLink);
  }

  updateCartCount();
  renderShops();
  renderProducts();
}

document.addEventListener("DOMContentLoaded", initializeApp);

/* ---------- GLOBAL FUNCTIONS ---------- */

window.addCart = addCart;
window.removeCart = removeCart;
window.openShop = openShop;
window.openCart = openCart;
window.openLogin = openLogin;
window.googleLogin = googleLogin;
window.emailLogin = emailLogin;
window.emailRegister = emailRegister;
window.checkout = checkout;
window.placeOrderFromCheckout = placeOrderFromCheckout;
window.openMerchant = openMerchant;
window.openLocation = openLocation;
window.saveAreaFromModal = saveAreaFromModal;
window.openTracking = openTracking;
window.openHelp = openHelp;
window.toast = toast;
