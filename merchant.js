/* ==========================================
   HaatNova - Merchant & Shop System
   File: merchant.js
========================================== */

const HN_MERCHANTS = "merchants";
const HN_PRODUCTS = "products";

/* FIREBASE */
function hnMerchantDB() {
    if (!window.db) {
        throw new Error("Firebase is not connected.");
    }
    return window.db;
}

/* CURRENT USER */
function hnMerchantUser() {
    const user = window.auth?.currentUser;

    if (!user) {
        throw new Error("Please login first.");
    }

    return user;
}

/* GET ALL ACTIVE SHOPS */
async function getAllShops() {

    const db = hnMerchantDB();

    const snapshot = await db
        .collection(HN_MERCHANTS)
        .where("status", "==", "active")
        .get();

    const shops = [];

    snapshot.forEach(doc => {

        shops.push({
            id: doc.id,
            ...doc.data()
        });

    });

    return shops;
}

/* GET SHOP DETAILS */
async function getShopDetails(shopId) {

    const db = hnMerchantDB();

    if (!shopId) {
        throw new Error("Shop ID is required.");
    }

    const doc = await db
        .collection(HN_MERCHANTS)
        .doc(shopId)
        .get();

    if (!doc.exists) {
        throw new Error("Shop not found.");
    }

    return {
        id: doc.id,
        ...doc.data()
    };
}

/* GET SHOP PRODUCTS */
async function getShopProducts(shopId) {

    const db = hnMerchantDB();

    const snapshot = await db
        .collection(HN_PRODUCTS)
        .where("merchantId", "==", shopId)
        .where("status", "==", "active")
        .get();

    const products = [];

    snapshot.forEach(doc => {

        products.push({
            id: doc.id,
            ...doc.data()
        });

    });

    return products;
}

/* SEARCH PRODUCTS */
async function searchMerchantProducts(searchText) {

    const db = hnMerchantDB();

    const query = String(searchText || "")
        .trim()
        .toLowerCase();

    if (!query) return [];

    const snapshot = await db
        .collection(HN_PRODUCTS)
        .where("status", "==", "active")
        .get();

    const products = [];

    snapshot.forEach(doc => {

        const product = doc.data();

        const name = String(product.name || "")
            .toLowerCase();

        const category = String(product.category || "")
            .toLowerCase();

        if (
            name.includes(query) ||
            category.includes(query)
        ) {

            products.push({
                id: doc.id,
                ...product
            });

        }

    });

    return products;
}

/* GET PRODUCTS BY CATEGORY */
async function getProductsByCategory(category) {

    const db = hnMerchantDB();

    const snapshot = await db
        .collection(HN_PRODUCTS)
        .where("category", "==", category)
        .where("status", "==", "active")
        .get();

    const products = [];

    snapshot.forEach(doc => {

        products.push({
            id: doc.id,
            ...doc.data()
        });

    });

    return products;
}

/* GET MERCHANT OWN SHOP */
async function getMyShop() {

    const db = hnMerchantDB();
    const user = hnMerchantUser();

    const snapshot = await db
        .collection(HN_MERCHANTS)
        .where("ownerId", "==", user.uid)
        .limit(1)
        .get();

    if (snapshot.empty) {
        return null;
    }

    const doc = snapshot.docs[0];

    return {
        id: doc.id,
        ...doc.data()
    };
}

/* CHECK SHOP OPEN STATUS */
function isShopOpen(shop) {

    if (!shop || shop.status !== "active") {
        return false;
    }

    if (shop.isOpen === false) {
        return false;
    }

    return true;
}

/* GET SHOP RIDER DETAILS */
function getShopRider(shop) {

    if (!shop) return null;

    const rider = shop.ownRider;

    if (!rider || rider.enabled !== true) {
        return null;
    }

    return {
        riderId: rider.riderId || null,
        riderName: rider.name || "",
        vehicle: rider.vehicle || "bike",
        vehicleIcon:
            window.HaatNovaTracking?.getVehicleIcon(
                rider.vehicle
            ) || "🏍️"
    };
}

/* RENDER SHOPS */
function renderShops(shops, containerId = "shop-list") {

    const container = document.getElementById(containerId);

    if (!container) return;

    container.replaceChildren();

    shops.forEach(shop => {

        const card = document.createElement("div");
        card.className = "shop-card";

        const image = document.createElement("img");
        image.src = shop.coverImage || shop.logo || "";
        image.alt = shop.name || "Shop";
        image.loading = "lazy";

        const name = document.createElement("h3");
        name.textContent = shop.name || "Shop";

        const description = document.createElement("p");
        description.textContent =
            shop.description || "";

        const status = document.createElement("span");

        const open = isShopOpen(shop);

        status.textContent = open
            ? "খোলা আছে"
            : "বন্ধ আছে";

        status.className = open
            ? "shop-open"
            : "shop-closed";

        const button = document.createElement("button");

        button.textContent = "দোকান দেখুন";

        button.addEventListener("click", () => {

            // No shop.html exists — go back to home with shop id hash
            window.location.href =
                "hnindex.html#shop=" +
                encodeURIComponent(shop.id);

        });

        card.append(
            image,
            name,
            description,
            status,
            button
        );

        container.appendChild(card);

    });
}

/* RENDER PRODUCTS */
function renderMerchantProducts(
    products,
    containerId = "product-list"
) {

    const container = document.getElementById(containerId);

    if (!container) return;

    container.replaceChildren();

    products.forEach(product => {

        const card = document.createElement("div");
        card.className = "product-card";

        const image = document.createElement("img");

        image.src = product.image || "";
        image.alt = product.name || "Product";
        image.loading = "lazy";

        const name = document.createElement("h3");
        name.textContent = product.name || "Product";

        const price = document.createElement("p");

        price.textContent =
            "৳" + Number(product.price || 0).toFixed(2);

        const button = document.createElement("button");

        button.textContent = "কার্টে যোগ করুন";

        button.addEventListener("click", () => {

            if (!window.HaatNovaCart) {
                alert("Cart system is not loaded.");
                return;
            }

            const payload = {
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                merchantId: product.merchantId,
                merchantName: product.merchantName
            };

            // Support both addProduct (cart.js) and addToCart (alias)
            const added = (window.HaatNovaCart.addProduct || window.HaatNovaCart.addToCart)(payload);

            if (added) {
                alert("পণ্য কার্টে যোগ হয়েছে!");
            }

        });

        card.append(
            image,
            name,
            price,
            button
        );

        container.appendChild(card);

    });
}

/* GLOBAL EXPORT */
window.HaatNovaMerchant = {

    getAllShops,
    getShopDetails,
    getShopProducts,
    searchMerchantProducts,
    getProductsByCategory,
    getMyShop,

    isShopOpen,
    getShopRider,

    renderShops,
    renderMerchantProducts

};

console.log("HaatNova Merchant System Loaded");
