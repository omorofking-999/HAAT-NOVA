/* ==========================================
   HaatNova - Live Rider Tracking
   File: tracking.js
========================================== */

const HN_TRACKING_CONFIG = {
    collection: "orders",
    updateInterval: 5000,
    minimumMovement: 10
};

let hnRiderWatchId = null;
let hnLastPosition = null;
let hnLastUpdateTime = 0;

/* FIREBASE */
function hnTrackingDB() {
    if (!window.db) {
        throw new Error("Firebase is not connected.");
    }
    return window.db;
}

/* CURRENT USER */
function hnTrackingUser() {
    const user = window.auth?.currentUser;

    if (!user) {
        throw new Error("Please login first.");
    }

    return user;
}

/* DISTANCE CALCULATION */
function hnCalculateDistance(lat1, lon1, lat2, lon2) {

    const R = 6371;
    const toRad = value => value * Math.PI / 180;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );

    return R * c;
}

/* DISTANCE LABEL */
function hnDistanceLabel(distance) {

    if (!Number.isFinite(distance)) return "দূরত্ব পাওয়া যায়নি";

    if (distance < 1) {
        return Math.round(distance * 1000) + " মিটার";
    }

    return distance.toFixed(2) + " কিমি";
}

/* VEHICLE ICON */
function getRiderVehicleIcon(vehicle) {

    const icons = {
        bike: "🏍️",
        motorcycle: "🏍️",
        bicycle: "🚲",
        cycle: "🚲",
        scooter: "🛵"
    };

    return icons[String(vehicle || "").toLowerCase()] || "🚴";
}

/* GET RIDER LOCATION */
function getCurrentRiderLocation() {

    return new Promise((resolve, reject) => {

        if (!navigator.geolocation) {
            reject(new Error("GPS is not supported."));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            position => resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy
            }),
            error => reject(error),
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 3000
            }
        );
    });
}

/* VERIFY RIDER ASSIGNMENT */
async function hnVerifyAssignedRider(orderId, userId) {

    const db = hnTrackingDB();

    const doc = await db
        .collection(HN_TRACKING_CONFIG.collection)
        .doc(orderId)
        .get();

    if (!doc.exists) {
        throw new Error("Order not found.");
    }

    const order = doc.data();

    if (
        order.riderId !== userId &&
        order.assignedRiderId !== userId
    ) {
        throw new Error("You are not assigned to this order.");
    }

    if (
        ["delivered", "cancelled", "rejected"].includes(
            order.orderStatus
        )
    ) {
        throw new Error("Tracking is closed for this order.");
    }

    return order;
}

/* UPDATE RIDER LOCATION */
async function updateRiderLocation(orderId, location) {

    const db = hnTrackingDB();
    const user = hnTrackingUser();

    if (!orderId || !location) {
        throw new Error("Invalid tracking information.");
    }

    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 ||
        longitude < -180 || longitude > 180
    ) {
        throw new Error("Invalid GPS coordinates.");
    }

    const orderRef = db
        .collection(HN_TRACKING_CONFIG.collection)
        .doc(orderId);

    await db.runTransaction(async transaction => {

        const doc = await transaction.get(orderRef);

        if (!doc.exists) {
            throw new Error("Order not found.");
        }

        const order = doc.data();

        if (
            order.riderId !== user.uid &&
            order.assignedRiderId !== user.uid
        ) {
            throw new Error("Unauthorized rider.");
        }

        if (
            ["delivered", "cancelled", "rejected"].includes(
                order.orderStatus
            )
        ) {
            throw new Error("Tracking is closed.");
        }

        transaction.update(orderRef, {
            "tracking.enabled": true,
            "tracking.latitude": latitude,
            "tracking.longitude": longitude,
            "tracking.updatedAt":
                firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt:
                firebase.firestore.FieldValue.serverTimestamp()
        });
    });

    return true;
}

/* START RIDER LIVE TRACKING */
async function startRiderTracking(orderId, vehicle = "bike") {

    const user = hnTrackingUser();

    if (!navigator.geolocation) {
        throw new Error("Your device does not support GPS.");
    }

    if (hnRiderWatchId !== null) {
        stopRiderTracking();
    }

    await hnVerifyAssignedRider(orderId, user.uid);

    const allowedVehicles = [
        "bike",
        "motorcycle",
        "bicycle",
        "cycle",
        "scooter"
    ];

    if (!allowedVehicles.includes(vehicle)) {
        throw new Error("Invalid rider vehicle.");
    }

    hnLastPosition = null;
    hnLastUpdateTime = 0;

    hnRiderWatchId = navigator.geolocation.watchPosition(
        async position => {

            const location = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy
            };

            const now = Date.now();

            let shouldUpdate = !hnLastPosition;

            if (hnLastPosition) {

                const moved = hnCalculateDistance(
                    hnLastPosition.latitude,
                    hnLastPosition.longitude,
                    location.latitude,
                    location.longitude
                ) * 1000;

                shouldUpdate =
                    moved >= HN_TRACKING_CONFIG.minimumMovement &&
                    now - hnLastUpdateTime >=
                    HN_TRACKING_CONFIG.updateInterval;
            }

            if (!shouldUpdate) return;

            try {

                await updateRiderLocation(orderId, location);

                hnLastPosition = location;
                hnLastUpdateTime = now;

                window.dispatchEvent(
                    new CustomEvent("haatnova:rider-location-updated", {
                        detail: {
                            orderId,
                            location,
                            vehicle,
                            icon: getRiderVehicleIcon(vehicle)
                        }
                    })
                );

            } catch (error) {
                console.error("Location update failed:", error);
            }

        },
        error => {
            console.error("GPS Error:", error);
            window.dispatchEvent(
                new CustomEvent("haatnova:tracking-error", {
                    detail: error.message
                })
            );
        },
        {
            enableHighAccuracy: true,
            maximumAge: 3000,
            timeout: 15000
        }
    );

    return true;
}

/* STOP RIDER TRACKING */
function stopRiderTracking() {

    if (hnRiderWatchId !== null) {

        navigator.geolocation.clearWatch(
            hnRiderWatchId
        );

        hnRiderWatchId = null;
    }

    hnLastPosition = null;
    hnLastUpdateTime = 0;

    return true;
}

/* CUSTOMER LIVE TRACKING */
function listenToRiderLocation(orderId, callback) {

    if (!window.HaatNovaOrders) {
        throw new Error("Orders system is not loaded.");
    }

    return window.HaatNovaOrders.listenToOrder(
        orderId,
        order => {

            if (!order) {
                callback(null);
                return;
            }

            const tracking = order.tracking || {};

            if (
                tracking.enabled !== true ||
                !Number.isFinite(Number(tracking.latitude)) ||
                !Number.isFinite(Number(tracking.longitude))
            ) {
                callback({
                    available: false,
                    status: order.orderStatus
                });
                return;
            }

            const riderLocation = {
                latitude: Number(tracking.latitude),
                longitude: Number(tracking.longitude)
            };

            const address = order.address || {};

            let distance = null;

            if (
                Number.isFinite(Number(address.latitude)) &&
                Number.isFinite(Number(address.longitude)) &&
                address.latitude !== null &&
                address.longitude !== null
            ) {
                distance = hnCalculateDistance(
                    riderLocation.latitude,
                    riderLocation.longitude,
                    Number(address.latitude),
                    Number(address.longitude)
                );
            }

            callback({
                available: true,
                location: riderLocation,
                distance,
                distanceLabel:
                    distance === null
                        ? "দূরত্ব পাওয়া যায়নি"
                        : hnDistanceLabel(distance),
                status: order.orderStatus,
                vehicle: order.riderVehicle || "bike",
                vehicleIcon: getRiderVehicleIcon(
                    order.riderVehicle
                ),
                updatedAt: tracking.updatedAt || null
            });
        }
    );
}

/* UPDATE TRACKING UI */
function updateTrackingUI(data) {

    if (!data) return;

    document.querySelectorAll("[data-rider-icon]")
        .forEach(element => {
            element.textContent = data.vehicleIcon || "🚴";
        });

    document.querySelectorAll("[data-rider-distance]")
        .forEach(element => {
            element.textContent =
                data.distanceLabel || "অপেক্ষা করুন";
        });

    document.querySelectorAll("[data-order-status]")
        .forEach(element => {
            element.textContent =
                window.HaatNovaOrders.getStatusLabel(data.status);
        });
}

/* GLOBAL EXPORT */
window.HaatNovaTracking = {

    getCurrentRiderLocation,
    updateRiderLocation,
    startRiderTracking,
    stopRiderTracking,
    listenToRiderLocation,
    calculateDistance: hnCalculateDistance,
    getVehicleIcon: getRiderVehicleIcon,
    updateTrackingUI

};

console.log("HaatNova Live Tracking Loaded");
