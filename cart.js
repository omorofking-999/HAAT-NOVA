/* =====================================
   HaatNova - Shopping Cart System
   File: cart.js
===================================== */

const HN_CART_KEY = "haatnova_cart";

/* GET CART */
function getCart() {
    try {
        return JSON.parse(
            localStorage.getItem(HN_CART_KEY)
        ) || [];
    } catch (error) {
        return [];
    }
}

/* SAVE CART */
function saveCart(cart) {
    localStorage.setItem(
        HN_CART_KEY,
        JSON.stringify(cart)
    );

    updateCartUI();
}

/* ADD TO CART */
function addToCart(product, quantity = 1) {

    if (!product || !product.id) {
        console.error("Invalid product");
        return false;
    }

    const cart = getCart();

    const existing = cart.find(
        item => item.id === product.id
    );

    if (existing) {
        existing.quantity += quantity;
    } else {
        cart.push({
            id: product.id,
            name: product.name || "Product",
            price: Number(product.price) || 0,
            image: product.image || "",
            merchantId: product.merchantId || "",
            merchantName: product.merchantName || "",
            quantity: quantity
        });
    }

    saveCart(cart);
    return true;
}

/* REMOVE ITEM */
function removeFromCart(productId) {

    const cart = getCart().filter(
        item => item.id !== productId
    );

    saveCart(cart);
}

/* UPDATE QUANTITY */
function updateCartQuantity(productId, quantity) {

    const cart = getCart();

    const item = cart.find(
        item => item.id === productId
    );

    if (!item) return;

    item.quantity = Number(quantity);

    if (item.quantity <= 0) {
        removeFromCart(productId);
        return;
    }

    saveCart(cart);
}

/* INCREASE QUANTITY */
function increaseCartQuantity(productId) {

    const cart = getCart();
    const item = cart.find(
        item => item.id === productId
    );

    if (item) {
        item.quantity++;
        saveCart(cart);
    }
}

/* DECREASE QUANTITY */
function decreaseCartQuantity(productId) {

    const cart = getCart();
    const item = cart.find(
        item => item.id === productId
    );

    if (item) {
        item.quantity--;

        if (item.quantity <= 0) {
            removeFromCart(productId);
        } else {
            saveCart(cart);
        }
    }
}

/* TOTAL ITEMS */
function getCartCount() {

    return getCart().reduce(
        (total, item) => total + item.quantity,
        0
    );
}

/* TOTAL PRICE */
function getCartTotal() {

    return getCart().reduce(
        (total, item) =>
            total + (item.price * item.quantity),
        0
    );
}

/* CLEAR CART */
function clearCart() {
    localStorage.removeItem(HN_CART_KEY);
    updateCartUI();
}

/* UPDATE CART UI */
function updateCartUI() {

    const count = getCartCount();
    const total = getCartTotal();

    document.querySelectorAll(
        "[data-cart-count]"
    ).forEach(element => {
        element.textContent = count;
    });

    document.querySelectorAll(
        "[data-cart-total]"
    ).forEach(element => {
        element.textContent = "৳" + total.toFixed(2);
    });
}

/* GET CHECKOUT DATA */
function getCheckoutData() {

    return {
        items: getCart(),
        itemCount: getCartCount(),
        subtotal: getCartTotal()
    };
}

/* INITIALIZE */
document.addEventListener("DOMContentLoaded", () => {
    updateCartUI();
});

/* GLOBAL EXPORT */
window.HaatNovaCart = {
    getCart,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    increaseCartQuantity,
    decreaseCartQuantity,
    getCartCount,
    getCartTotal,
    clearCart,
    getCheckoutData
};
