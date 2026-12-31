/* ==========================================
   HaatNova - Customer Notifications
   File: notifications.js
========================================== */

const HN_NOTIFICATION_COLLECTION = "notifications";

/* FIREBASE CHECK */
function hnNotificationDB() {
    if (!window.db) {
        throw new Error("Firebase is not connected.");
    }

    return window.db;
}

/* CURRENT USER */
function hnNotificationUser() {
    const user = window.auth?.currentUser;

    if (!user) {
        throw new Error("Please login first.");
    }

    return user;
}

/* NOTIFICATION TYPES */
const HN_NOTIFICATION_TYPES = {

    order_placed: {
        title: "অর্ডার সফল হয়েছে",
        message: "আপনার অর্ডার গ্রহণ করা হয়েছে।"
    },

    order_confirmed: {
        title: "অর্ডার নিশ্চিত হয়েছে",
        message: "আপনার অর্ডারটি নিশ্চিত করা হয়েছে।"
    },

    order_rejected: {
        title: "অর্ডার বাতিল হয়েছে",
        message: "আপনার অর্ডারটি গ্রহণ করা সম্ভব হয়নি।"
    },

    order_preparing: {
        title: "অর্ডার প্রস্তুত হচ্ছে",
        message: "দোকান আপনার অর্ডার প্রস্তুত করছে।"
    },

    rider_assigned: {
        title: "রাইডার নিয়োগ করা হয়েছে",
        message: "আপনার অর্ডারের জন্য একজন রাইডার নিয়োগ করা হয়েছে।"
    },

    order_picked_up: {
        title: "অর্ডার সংগ্রহ করা হয়েছে",
        message: "রাইডার আপনার অর্ডার সংগ্রহ করেছেন।"
    },

    order_on_the_way: {
        title: "রাইডার পথে রয়েছেন",
        message: "আপনার অর্ডার আপনার কাছে পৌঁছে দেওয়া হচ্ছে।"
    },

    order_delivered: {
        title: "ডেলিভারি সম্পন্ন",
        message: "আপনার অর্ডার সফলভাবে ডেলিভারি হয়েছে।"
    },

    payment_success: {
        title: "পেমেন্ট সফল",
        message: "আপনার পেমেন্ট সফলভাবে সম্পন্ন হয়েছে।"
    },

    payment_failed: {
        title: "পেমেন্ট ব্যর্থ",
        message: "আপনার পেমেন্ট সম্পন্ন হয়নি।"
    }
};

/* CREATE NOTIFICATION */
async function createNotification(data) {

    const db = hnNotificationDB();
    const user = hnNotificationUser();

    if (!data || !data.type) {
        throw new Error("Notification type is required.");
    }

    const template = HN_NOTIFICATION_TYPES[data.type];

    if (!template) {
        throw new Error("Invalid notification type.");
    }

    const notification = {

        userId: user.uid,

        type: data.type,

        title: template.title,

        message: data.message || template.message,

        orderId: data.orderId || null,

        orderNumber: data.orderNumber || null,

        read: false,

        createdAt:
            firebase.firestore.FieldValue.serverTimestamp()

    };

    const result = await db
        .collection(HN_NOTIFICATION_COLLECTION)
        .add(notification);

    return {
        success: true,
        id: result.id
    };
}

/* GET NOTIFICATION HISTORY */
async function getNotifications() {

    const db = hnNotificationDB();
    const user = hnNotificationUser();

    const snapshot = await db
        .collection(HN_NOTIFICATION_COLLECTION)
        .where("userId", "==", user.uid)
        .get();

    const notifications = [];

    snapshot.forEach(doc => {

        notifications.push({
            id: doc.id,
            ...doc.data()
        });

    });

    return notifications.sort((a, b) => {

        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;

        return dateB - dateA;

    });
}

/* UNREAD COUNT */
async function getUnreadNotificationCount() {

    const notifications = await getNotifications();

    return notifications.filter(
        notification => notification.read === false
    ).length;
}

/* MARK AS READ */
async function markNotificationAsRead(notificationId) {

    const db = hnNotificationDB();
    const user = hnNotificationUser();

    const ref = db
        .collection(HN_NOTIFICATION_COLLECTION)
        .doc(notificationId);

    await db.runTransaction(async transaction => {

        const doc = await transaction.get(ref);

        if (!doc.exists) {
            throw new Error("Notification not found.");
        }

        if (doc.data().userId !== user.uid) {
            throw new Error("Unauthorized access.");
        }

        transaction.update(ref, {
            read: true,
            readAt:
                firebase.firestore.FieldValue.serverTimestamp()
        });

    });

    return true;
}

/* MARK ALL AS READ */
async function markAllNotificationsAsRead() {

    const db = hnNotificationDB();
    const user = hnNotificationUser();

    const snapshot = await db
        .collection(HN_NOTIFICATION_COLLECTION)
        .where("userId", "==", user.uid)
        .where("read", "==", false)
        .get();

    const batch = db.batch();

    snapshot.forEach(doc => {

        batch.update(doc.ref, {
            read: true,
            readAt:
                firebase.firestore.FieldValue.serverTimestamp()
        });

    });

    await batch.commit();

    return true;
}

/* DELETE NOTIFICATION */
async function deleteNotification(notificationId) {

    const db = hnNotificationDB();
    const user = hnNotificationUser();

    const ref = db
        .collection(HN_NOTIFICATION_COLLECTION)
        .doc(notificationId);

    await db.runTransaction(async transaction => {

        const doc = await transaction.get(ref);

        if (!doc.exists) return;

        if (doc.data().userId !== user.uid) {
            throw new Error("Unauthorized access.");
        }

        transaction.delete(ref);

    });

    return true;
}

/* REALTIME NOTIFICATION LISTENER */
function listenToNotifications(callback) {

    const db = hnNotificationDB();
    const user = hnNotificationUser();

    if (typeof callback !== "function") {
        throw new Error("Callback is required.");
    }

    return db
        .collection(HN_NOTIFICATION_COLLECTION)
        .where("userId", "==", user.uid)
        .onSnapshot(snapshot => {

            const notifications = [];

            snapshot.forEach(doc => {

                notifications.push({
                    id: doc.id,
                    ...doc.data()
                });

            });

            notifications.sort((a, b) => {

                const dateA = a.createdAt?.toMillis?.() || 0;
                const dateB = b.createdAt?.toMillis?.() || 0;

                return dateB - dateA;

            });

            callback(notifications);

        }, error => {

            console.error(
                "Notification listener error:",
                error
            );

        });
}

/* BROWSER NOTIFICATION PERMISSION */
async function requestBrowserNotificationPermission() {

    if (!("Notification" in window)) {
        return {
            success: false,
            message: "Browser notification is not supported."
        };
    }

    const permission =
        await Notification.requestPermission();

    return {
        success: permission === "granted",
        permission
    };
}

/* SHOW BROWSER NOTIFICATION */
function showBrowserNotification(title, message) {

    if (
        !("Notification" in window) ||
        Notification.permission !== "granted"
    ) {
        return false;
    }

    if ("serviceWorker" in navigator) {

        navigator.serviceWorker.ready
            .then(registration => {

                registration.showNotification(title, {
                    body: message,
                    icon: "/icon-192.png",
                    badge: "/icon-192.png",
                    tag: "haatnova-notification"
                });

            });

        return true;
    }

    return false;
}

/* NOTIFICATION UI */
function renderNotifications(notifications) {

    const container = document.getElementById(
        "notification-list"
    );

    if (!container) return;

    if (!notifications.length) {

        container.innerHTML =
            '<p class="empty-notifications">কোনো নোটিফিকেশন নেই।</p>';

        return;
    }

    container.replaceChildren();

    notifications.forEach(notification => {

        const item = document.createElement("div");

        item.className =
            "notification-item" +
            (notification.read ? "" : " unread");

        const title = document.createElement("h4");
        title.textContent = notification.title;

        const message = document.createElement("p");
        message.textContent = notification.message;

        const order = document.createElement("small");
        order.textContent = notification.orderNumber
            ? "অর্ডার: " + notification.orderNumber
            : "";

        item.append(title, message, order);

        if (!notification.read) {

            const button = document.createElement("button");

            button.textContent = "পড়া হয়েছে";

            button.addEventListener("click", async () => {

                await markNotificationAsRead(
                    notification.id
                );

            });

            item.appendChild(button);
        }

        container.appendChild(item);

    });
}

/* GLOBAL EXPORT */
window.HaatNovaNotifications = {

    createNotification,
    getNotifications,
    getUnreadNotificationCount,

    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification,

    listenToNotifications,
    requestBrowserNotificationPermission,
    showBrowserNotification,
    renderNotifications,

    types: HN_NOTIFICATION_TYPES

};

console.log("HaatNova Notifications Loaded");
