/* =====================================
   HAATNOVA - MAIN APPLICATION
   File: app.js
   Connected with cart.js, location.js, Firebase
===================================== */

const $ = (id) => document.getElementById(id);

let activeCat = "All";
let shops = [];
let products = [];
let marketplaceLoaded = false;
let marketplaceLoading = false;
let selectedShopId = null;

const HN_CATEGORY_LABELS = {
  Food: "Food & Dining",
  Grocery: "Grocery",
  Fashion: "Fashion",
  Electronics: "Electronics",
  Beauty: "Beauty & Care",
  "Beauty & Care": "Beauty & Care",
  Home: "Home & Living",
  "Home & Living": "Home & Living",
  Medicine: "Health & Care",
  "Health & Care": "Health & Care",
  Books: "Books & Stationery",
  "Books & Stationery": "Books & Stationery",
  Sports: "Sports",
  Gifts: "Gifts & More",
  Services: "Local Services",
  Other: "Other"
};

function hnText(value, fallback = "") {
  return String(value ?? fallback).trim();
}

function hnMoney(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function hnCategoryKey(value) {
  const category = hnText(value);
  const aliases = {
    "Food & Dining": "Food",
    "Beauty & Care": "Beauty",
    "Home & Living": "Home",
    "Health & Care": "Medicine",
    "Books & Stationery": "Books",
    "Gifts & More": "Gifts",
    "Local Services": "Services"
  };
  return aliases[category] || category;
}

function hnShopName(shop) {
  return hnText(shop.name || shop.shopName || shop.businessName, "দোকান");
}

function hnProductShopName(product) {
  if (product.merchantName) return hnText(product.merchantName);
  const shop = shops.find(item => String(item.id) === String(product.merchantId));
  return shop ? hnShopName(shop) : "";
}

function hnNormalizeShop(doc) {
  const data = doc.data();
  return {
    id: doc.id,
    ...data,
    name: hnShopName(data),
    category: hnCategoryKey(data.category),
    description: hnText(data.description || data.products),
    image: hnText(data.coverImage || data.shopPhotoURL || data.shopPhoto || data.logo || data.image),
    isOpen: data.isOpen !== false
  };
}

function hnNormalizeProduct(doc) {
  const data = doc.data();
  return {
    id: doc.id,
    ...data,
    name: hnText(data.name || data.productName),
    price: hnMoney(data.price),
    category: hnCategoryKey(data.category),
    image: hnText(data.image || data.imageUrl || data.photoURL),
    merchantId: hnText(data.merchantId),
    merchantName: hnText(data.merchantName)
  };
}

async function loadMarketplace(force = false) {
  if (marketplaceLoading) return;
  if (marketplaceLoaded && !force) return;
  if (!window.db) {
    marketplaceLoaded = false;
    renderMarketplaceMessage("Firebase সংযোগ পাওয়া যায়নি। পরে আবার চেষ্টা করুন।");
    return;
  }

  marketplaceLoading = true;
  renderMarketplaceMessage("আসল দোকান ও পণ্যের তথ্য লোড হচ্ছে...");

  try {
    const [shopSnapshot, productSnapshot] = await Promise.all([
      window.db.collection("merchants").where("status", "==", "active").get(),
      window.db.collection("products").where("status", "==", "active").get()
    ]);

    shops = shopSnapshot.docs
      .map(hnNormalizeShop)
      .filter(shop => shop.name && shop.status === "active");

    const activeShopIds = new Set(shops.map(shop => String(shop.id)));
    products = productSnapshot.docs
      .map(hnNormalizeProduct)
      .filter(product => product.name && product.price >= 0 && activeShopIds.has(String(product.merchantId)));

    marketplaceLoaded = true;
    renderMarketplace();
  } catch (error) {
    console.error("[HaatNova marketplace]", error);
    renderMarketplaceMessage("দোকান ও পণ্যের তথ্য আনা যায়নি। Firebase Rules ও সংযোগ পরীক্ষা করুন।");
  } finally {
    marketplaceLoading = false;
  }
}

function renderMarketplaceMessage(message) {
  const grid = $("hnMarketplaceContent");
  if (grid) grid.innerHTML = `<p class="empty">${message}</p>`;
}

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
  const product = products.find(item => String(item.id) === String(productId));
  if (!product) { toast("পণ্যটি পাওয়া যায়নি। তালিকা রিফ্রেশ করুন।"); return; }

  const payload = {
    id: product.id,
    name: product.name,
    price: product.price,
    image: product.image,
    merchantId: product.merchantId,
    merchantName: hnProductShopName(product),
    category: product.category,
    qty: 1
  };

  if (window.HaatNovaCart) {
    window.HaatNovaCart.addProduct(payload);
  } else {
    const items = getCart();
    const existing = items.find(item => String(item.id) === String(productId));
    if (existing) existing.qty = Number(existing.qty || existing.quantity || 0) + 1;
    else items.push(payload);
    localStorage.setItem("haatnova_cart", JSON.stringify(items));
    updateCartCount();
  }
  toast("পণ্যটি কার্টে যোগ হয়েছে");
}

function removeCart(productId) {
  if (window.HaatNovaCart) {
    const item = window.HaatNovaCart.getCart().find(product => String(product.id) === String(productId));
    if (!item) return;
    window.HaatNovaCart.changeQuantity(productId, Number(item.qty || item.quantity || 0) - 1);
  } else {
    const items = getCart();
    const item = items.find(product => String(product.id) === String(productId));
    if (!item) return;
    item.qty = Number(item.qty || item.quantity || 0) - 1;
    localStorage.setItem("haatnova_cart", JSON.stringify(items.filter(product => product.qty > 0)));
    updateCartCount();
  }
  openCart();
}

function openCart() {
  const items = getCart();
  const total = window.HaatNovaCart
    ? window.HaatNovaCart.getCartTotal()
    : items.reduce((sum, item) => sum + hnMoney(item.price) * Number(item.qty || item.quantity || 0), 0);

  showModal("আপনার কার্ট", items.length ? `
    ${items.map(item => `
      <div class="cart-line">
        <span>${item.name || "পণ্য"} × ${item.qty || item.quantity || 0}</span>
        <b>৳${hnMoney(item.price) * Number(item.qty || item.quantity || 0)}
          <button class="open-shop" onclick="removeCart('${String(item.id).replace(/'/g, "\\'")}')">−</button>
          <button class="open-shop" onclick="addCart('${String(item.id).replace(/'/g, "\\'")}');openCart()">+</button>
        </b>
      </div>`).join("")}
    <div class="cart-line"><b>মোট</b><b>৳${total}</b></div>
    <button class="modal-action" onclick="checkout()">অর্ডার করতে এগিয়ে যান</button>
  ` : '<div class="empty">🛒<br>আপনার কার্ট এখনো খালি।</div>');
}

function getSearch() {
  return $("searchInput")?.value.trim().toLowerCase() || "";
}

function ensureMarketplaceContainer() {
  let container = $("hnMarketplaceContent");
  if (container) return container;

  const categorySection = $("categories");
  if (!categorySection) return null;

  container = document.createElement("div");
  container.id = "hnMarketplaceContent";
  container.className = "hn-marketplace-content";
  container.style.cssText = "margin-top:20px;display:grid;gap:16px";
  categorySection.appendChild(container);
  return container;
}

function hnFilteredShops(category = activeCat) {
  const query = getSearch();
  return shops.filter(shop => {
    const categoryMatch = category === "All" || category === "সব" || shop.category === category;
    const queryMatch = !query || `${shop.name} ${shop.description} ${shop.category}`.toLowerCase().includes(query);
    return categoryMatch && queryMatch;
  });
}

function hnFilteredProducts(category = activeCat, shopId = null) {
  const query = getSearch();
  return products.filter(product => {
    const categoryMatch = category === "All" || category === "সব" || product.category === category;
    const shopMatch = !shopId || String(product.merchantId) === String(shopId);
    const queryMatch = !query || `${product.name} ${hnProductShopName(product)} ${product.category}`.toLowerCase().includes(query);
    return categoryMatch && shopMatch && queryMatch;
  });
}

function renderMarketplace() {
  const container = ensureMarketplaceContainer();
  if (!container) return;

  const list = hnFilteredShops();
  const productList = hnFilteredProducts();
  if (!list.length && !productList.length) {
    container.innerHTML = '<div class="empty" style="padding:18px;text-align:center">এই বিভাগে এখনো কোনো অনুমোদিত সক্রিয় দোকান বা পণ্য নেই।</div>';
    return;
  }

  container.innerHTML = `
    ${list.length ? `<section><h3>দোকান</h3><div class="hn-shop-grid">${list.map(shop => `
      <article class="shop" style="border:1px solid #e5ece7;border-radius:14px;overflow:hidden;background:#fff">
        ${shop.image ? `<img src="${shop.image}" alt="${shop.name}" loading="lazy" style="width:100%;height:145px;object-fit:cover">` : ""}
        <div style="padding:12px"><h3>${shop.name}</h3><p>${shop.description}</p>
        <small>${HN_CATEGORY_LABELS[shop.category] || shop.category}</small>
        <button class="open-shop" onclick="openShop('${String(shop.id).replace(/'/g, "\\'")}')">দোকান দেখুন</button></div>
      </article>`).join("")}</div></section>` : ""}
    ${productList.length ? `<section><h3>পণ্য</h3><div class="hn-product-grid">${productList.map(product => `
      <article class="product" style="border:1px solid #e5ece7;border-radius:14px;padding:12px;background:#fff">
        ${product.image ? `<img src="${product.image}" alt="${product.name}" loading="lazy" style="width:100%;height:130px;object-fit:cover;border-radius:10px">` : ""}
        <h3>${product.name}</h3><small>${hnProductShopName(product)}</small>
        <div class="price-row"><b class="price">৳${product.price}</b><button class="add" onclick="addCart('${String(product.id).replace(/'/g, "\\'")}')">+</button></div>
      </article>`).join("")}</div></section>` : ""}
  `;
}

function renderShops() { renderMarketplace(); }
function renderProducts() { renderMarketplace(); }

function setCategory(category) {
  activeCat = category || "All";
  document.querySelectorAll(".cat, .chip, .cat-card").forEach(button => {
    const value = button.dataset.cat || button.dataset.filter || button.getAttribute("onclick")?.match(/openCategoryDashboard\('([^']+)'\)/)?.[1];
    button.classList.toggle("active", value === activeCat);
  });
  renderMarketplace();
}

function openCategoryDashboard(category = "All") {
  activeCat = category || "All";
  const labels = HN_CATEGORY_LABELS[activeCat] || (activeCat === "All" ? "সব বিভাগ" : activeCat);
  const selectedShops = hnFilteredShops(activeCat);
  const selectedProducts = hnFilteredProducts(activeCat);

  showModal(labels, `
    <div id="hnCategoryResults">
      ${selectedShops.length ? `<h4>দোকান</h4>${selectedShops.map(shop => `
        <div class="cart-line"><span><b>${shop.name}</b><br><small>${shop.description || ""}</small></span>
        <button class="open-shop" onclick="openShop('${String(shop.id).replace(/'/g, "\\'")}')">দেখুন</button></div>`).join("")}` : ""}
      ${selectedProducts.length ? `<h4>পণ্য</h4>${selectedProducts.map(product => `
        <div class="cart-line"><span>${product.name}<br><small>${hnProductShopName(product)}</small></span>
        <b>৳${product.price} <button class="open-shop" onclick="addCart('${String(product.id).replace(/'/g, "\\'")}')">যোগ</button></b></div>`).join("")}` : ""}
      ${!selectedShops.length && !selectedProducts.length ? '<div class="empty">এই বিভাগে এখনো কোনো অনুমোদিত সক্রিয় দোকান বা পণ্য নেই।</div>' : ""}
    </div>
  `);
}

function openShop(id) {
  const shop = shops.find(item => String(item.id) === String(id));
  if (!shop) { toast("দোকানটি পাওয়া যায়নি।"); return; }
  const items = products.filter(product => String(product.merchantId) === String(shop.id));
  showModal(shop.name, `
    <p>${shop.description || ""}<br>${HN_CATEGORY_LABELS[shop.category] || shop.category}</p>
    <h4>দোকানের পণ্য</h4>
    ${items.length ? items.map(product => `
      <div class="cart-line"><span>${product.name}</span><b>৳${product.price}
        <button class="open-shop" onclick="addCart('${String(product.id).replace(/'/g, "\\'")}')">যোগ</button></b></div>`).join("") : '<p>এই দোকানে এখনো কোনো সক্রিয় পণ্য নেই।</p>'}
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
  if (typeof window.hnOpenApplication === "function") {
    window.hnOpenApplication("merchant");
  } else {
    toast("মার্চেন্ট আবেদন ফর্ম লোড হয়নি।");
  }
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
    <button class="modal-action" onclick="submitTrackingLookup()">ট্র্যাক করুন</button>
    <div id="trackingResult"></div>
  `);
}

async function submitTrackingLookup() {
  const id = $("trackingId")?.value.trim();
  if (!id) { toast("অর্ডার আইডি লিখুন"); return; }
  if (!window.db) { toast("Firebase সংযোগ পাওয়া যায়নি"); return; }
  try {
    let doc = await window.db.collection("orders").doc(id).get();
    if (!doc.exists) {
      const snap = await window.db.collection("orders").where("orderNumber", "==", id).limit(1).get();
      if (snap.empty) throw new Error("এই আইডিতে কোনো অর্ডার পাওয়া যায়নি।");
      doc = snap.docs[0];
    }
    const data = doc.data() || {};
    $("trackingResult").innerHTML = `<p><b>অর্ডার:</b> ${data.orderNumber || doc.id}<br><b>স্ট্যাটাস:</b> ${data.status || "আপডেট নেই"}</p>`;
  } catch (error) {
    $("trackingResult").textContent = error.message || "অর্ডার খুঁজে পাওয়া যায়নি।";
  }
}

/* ---------- HELP LINE (WhatsApp / Telegram / Call / Email) ---------- */

const HELP_CONTACT = {
  whatsapp: "8801601315117",
  telegram: "omorofking999",
  phone: "+8801601315117",
  email: "omorofking@gmail.com"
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
  ensureMarketplaceContainer();
  loadMarketplace();
}

document.addEventListener("DOMContentLoaded", initializeApp);

/* ---------- GLOBAL FUNCTIONS ---------- */

window.addCart = addCart;
window.removeCart = removeCart;
window.openShop = openShop;
window.openCategoryDashboard = openCategoryDashboard;
window.loadMarketplace = loadMarketplace;
window.submitTrackingLookup = submitTrackingLookup;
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
