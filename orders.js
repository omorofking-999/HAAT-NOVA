/* ==========================================
   HaatNova - Orders Management System
   File: orders.js
========================================== */

const HN_ORDERS_COLLECTION = "orders";

/* FIREBASE CHECK */
function hnGetFirestore() {
    if (!window.db) {
        throw new Error("Firebase Firestore is not initialized.");
    }
    return window.db;
}

/* USER CHECK */
function hnGetCurrentUser() {
    const user = window.auth?.currentUser;

    if (!user) {
        throw new Error("Please login before placing an order.");
    }

    return user;
}

/* GENERATE ORDER NUMBER */
function hnGenerateOrderNumber() {
    const date = new Date();

    const datePart =
        date.getFullYear().toString() +
        String(date.getMonth() + 1).padStart(2, "0") +
        String(date.getDate()).padStart(2, "0");

    const randomPart = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();

    return "HN-" + datePart + "-" + randomPart;
}

/* VALIDATE CART */
function hnValidateOrderItems(items) {

    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Your cart is empty.");
    }

    return items.map(item => {

        const price = Number(item.price);
        // cart.js/app.js uses `qty`, legacy uses `quantity`
        const quantity = Number(item.quantity ?? item.qty);

        if (
            !item.id ||
            !Number.isFinite(price) ||
            price < 0 ||
            !Number.isInteger(quantity) ||
            quantity < 1
        ) {
            throw new Error("Invalid product information.");
        }

        return {
            productId: String(item.id),
            productName: String(item.name || "Product"),
            price: price,
            quantity: quantity,
            image: String(item.image || ""),
            merchantId: String(item.merchantId || ""),
            merchantName: String(item.merchantName || "")
        };
    });
}

/* CALCULATE TOTAL */
function hnCalculateOrderTotal(items, deliveryCharge = 0) {

    const subtotal = items.reduce(
        (total, item) =>
            total + item.price * item.quantity,
        0
    );

    const delivery = Number(deliveryCharge);

    if (!Number.isFinite(delivery) || delivery < 0) {
        throw new Error("Invalid delivery charge.");
    }

    return {
        subtotal,
        deliveryCharge: delivery,
        total: subtotal + delivery
    };
}

/* PLACE ORDER */
async function placeOrder(orderDetails) {

    const db = hnGetFirestore();
    const user = hnGetCurrentUser();

    if (!orderDetails || typeof orderDetails !== "object") {
        throw new Error("Invalid order details.");
    }

    const items = hnValidateOrderItems(
        orderDetails.items
    );

    const address = orderDetails.address;

    if (
        !address ||
        typeof address !== "object" ||
        !address.fullAddress
    ) {
        throw new Error("Please select a delivery address.");
    }

    const paymentMethod = orderDetails.paymentMethod;

    if (!paymentMethod || typeof paymentMethod !== "string") {
        throw new Error("Invalid payment method.");
    }

    // ডাইনামিক চেক: paymentMethods কালেকশনে মেথডটি চালু আছে কিনা
    try {
        const pmDoc = await db.collection("paymentMethods").doc(paymentMethod).get();
        if (!pmDoc.exists || pmDoc.data().enabled !== true) {
            throw new Error("Invalid payment method.");
        }
    } catch (err) {
        // Firestore রিড ব্যর্থ হলে পুরনো লজিক ফলব্যাক
        const allowedPayments = [
            "cash_on_delivery",
            "bikash",
            "nagad",
            "upay",
            "rocket",
            "debit_card",
            "credit_card"
        ];
        if (!allowedPayments.includes(paymentMethod)) {
            throw new Error("Invalid payment method.");
        }
    }

    const totals = hnCalculateOrderTotal(
        items,
        orderDetails.deliveryCharge || 0
    );

    const orderNumber = hnGenerateOrderNumber();

    const orderData = {
        orderNumber,

        customerId: user.uid,
        customerName:
            orderDetails.customerName ||
            user.displayName ||
            "Customer",

        customerEmail: user.email || "",

        items,

        address: {
            fullAddress: String(address.fullAddress),
            area: String(address.area || ""),
            city: String(address.city || ""),
            latitude: Number.isFinite(Number(address.latitude))
                ? Number(address.latitude)
                : null,
            longitude: Number.isFinite(Number(address.longitude))
                ? Number(address.longitude)
                : null
        },

        subtotal: totals.subtotal,
        deliveryCharge: totals.deliveryCharge,
        total: totals.total,

        paymentMethod,
        paymentStatus: "unpaid",

        orderStatus: "pending",

        riderId: null,
        riderName: null,
        riderVehicle: null,

        tracking: {
            enabled: false,
            latitude: null,
            longitude: null,
            updatedAt: null
        },

        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    const orderRef = await db
        .collection(HN_ORDERS_COLLECTION)
        .add(orderData);

    /* CLEAR CART AFTER SUCCESS */
    if (window.HaatNovaCart && typeof window.HaatNovaCart.clearCart === "function") {
        window.HaatNovaCart.clearCart();
    }

    return {
        success: true,
        orderId: orderRef.id,
        orderNumber: orderNumber,
        total: totals.total,
        message: "Order placed successfully."
    };
}

/* GET CUSTOMER ORDERS */
async function getMyOrders() {

    const db = hnGetFirestore();
    const user = hnGetCurrentUser();

    const snapshot = await db
        .collection(HN_ORDERS_COLLECTION)
        .where("customerId", "==", user.uid)
        .get();

    const orders = [];

    snapshot.forEach(doc => {
        orders.push({
            id: doc.id,
            ...doc.data()
        });
    });

    return orders.sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;

        return dateB - dateA;
    });
}

/* GET SINGLE ORDER */
async function getOrderDetails(orderId) {

    if (!orderId) {
        throw new Error("Order ID is required.");
    }

    const db = hnGetFirestore();
    const user = hnGetCurrentUser();

    const doc = await db
        .collection(HN_ORDERS_COLLECTION)
        .doc(orderId)
        .get();

    if (!doc.exists) {
        throw new Error("Order not found.");
    }

    const order = doc.data();

    if (order.customerId !== user.uid) {
        throw new Error("You cannot access this order.");
    }

    return {
        id: doc.id,
        ...order
    };
}

/* CANCEL ORDER */
async function cancelOrder(orderId) {

    const db = hnGetFirestore();
    const user = hnGetCurrentUser();

    const orderRef = db
        .collection(HN_ORDERS_COLLECTION)
        .doc(orderId);

    return db.runTransaction(async transaction => {

        const doc = await transaction.get(orderRef);

        if (!doc.exists) {
            throw new Error("Order not found.");
        }

        const order = doc.data();

        if (order.customerId !== user.uid) {
            throw new Error("Unauthorized request.");
        }

        if (order.orderStatus !== "pending") {
            throw new Error(
                "Only pending orders can be cancelled."
            );
        }

        transaction.update(orderRef, {
            orderStatus: "cancelled",
            cancelledAt:
                firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt:
                firebase.firestore.FieldValue.serverTimestamp()
        });

        return {
            success: true,
            message: "Order cancelled successfully."
        };
    });
}

/* REALTIME ORDER TRACKING */
function listenToOrder(orderId, callback) {

    const db = hnGetFirestore();
    const user = hnGetCurrentUser();

    if (!orderId || typeof callback !== "function") {
        throw new Error("Invalid order listener.");
    }

    return db
        .collection(HN_ORDERS_COLLECTION)
        .doc(orderId)
        .onSnapshot(doc => {

            if (!doc.exists) {
                callback(null);
                return;
            }

            const order = doc.data();

            if (order.customerId !== user.uid) {
                callback(null);
                return;
            }

            callback({
                id: doc.id,
                ...order
            });

        }, error => {
            console.error("Order listener error:", error);
        });
}

/* ORDER STATUS LABELS */
function getOrderStatusLabel(status) {

    const labels = {
        pending: "অর্ডার অপেক্ষমাণ",
        confirmed: "অর্ডার নিশ্চিত",
        preparing: "প্রস্তুত হচ্ছে",
        ready_for_pickup: "ডেলিভারির জন্য প্রস্তুত",
        picked_up: "রাইডার সংগ্রহ করেছেন",
        on_the_way: "আপনার পথে",
        delivered: "ডেলিভারি সম্পন্ন",
        cancelled: "অর্ডার বাতিল",
        rejected: "অর্ডার বাতিল করা হয়েছে"
    };

    return labels[status] || "অজানা অবস্থা";
}

/* GLOBAL EXPORT */
window.HaatNovaOrders = {

    placeOrder,
    getMyOrders,
    getOrderDetails,
    cancelOrder,
    listenToOrder,

    generateOrderNumber: hnGenerateOrderNumber,
    calculateTotal: hnCalculateOrderTotal,
    getStatusLabel: getOrderStatusLabel

};

console.log("HaatNova Orders System Loaded");
