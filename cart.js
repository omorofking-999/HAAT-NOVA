/* =====================================
   HAATNOVA - SHOPPING CART SYSTEM
   Connected with app.js
===================================== */

(function () {
    "use strict";

    const CART_KEY = "haatnova_cart";

    // Read cart
    function getCart() {
        try {
            return JSON.parse(
                localStorage.getItem(CART_KEY) || "[]"
            );
        } catch (error) {
            return [];
        }
    }

    // Save cart
    function saveCartData(items) {
        localStorage.setItem(
            CART_KEY,
            JSON.stringify(items)
        );

        updateCartDisplay();
    }

    // Total quantity
    function getCartCount() {
        return getCart().reduce(
            (total, item) => total + Number(item.qty || 0),
            0
        );
    }

    // Total price
    function getCartTotal() {
        return getCart().reduce(
            (total, item) =>
                total + Number(item.price || 0) *
                Number(item.qty || 0),
            0
        );
    }

    // Update cart counter
    function updateCartDisplay() {
        const count = getCartCount();
        const total = getCartTotal();

        const counter = document.getElementById("cartCount");

        if (counter) {
            counter.textContent = count;
        }

        document.querySelectorAll("[data-cart-count]")
            .forEach(element => {
                element.textContent = count;
            });

        document.querySelectorAll("[data-cart-total]")
            .forEach(element => {
                element.textContent = "৳" + total;
            });
    }

    // Add product
    function addProduct(product, quantity = 1) {
        if (!product || !product.id) return false;

        const items = getCart();
        const existing = items.find(
            item => item.id === product.id
        );

        if (existing) {
            existing.qty += quantity;
        } else {
            items.push({
                ...product,
                qty: quantity
            });
        }

        saveCartData(items);
        return true;
    }

    // Remove product
    function removeProduct(productId) {
        const items = getCart().filter(
            item => item.id !== productId
        );

        saveCartData(items);
    }

    // Update quantity
    function changeQuantity(productId, quantity) {
        const items = getCart();
        const item = items.find(
            product => product.id === productId
        );

        if (!item) return;

        item.qty = Number(quantity);

        saveCartData(
            items.filter(product => product.qty > 0)
        );
    }

    // Clear cart
    function clearCartData() {
        localStorage.removeItem(CART_KEY);
        updateCartDisplay();
    }

    // Checkout information
    function getCheckoutData() {
        return {
            items: getCart(),
            itemCount: getCartCount(),
            subtotal: getCartTotal()
        };
    }

    // Public API
    window.HaatNovaCart = {
        getCart,
        addProduct,
        removeProduct,
        changeQuantity,
        getCartCount,
        getCartTotal,
        clearCart: clearCartData,
        getCheckoutData,
        updateCartDisplay
    };

    document.addEventListener(
        "DOMContentLoaded",
        updateCartDisplay
    );

})();
