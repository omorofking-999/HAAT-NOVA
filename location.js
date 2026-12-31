/* =========================================
   HAATNOVA LOCATION SYSTEM
   File: location.js
   Firebase: Not required
========================================= */

const HNLocation = (() => {

  const STORAGE_KEY = "haatnova_delivery_location";

  let currentLocation = null;

  function getSavedLocation() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
    } catch {
      return null;
    }
  }

  function saveLocation(data) {
    if (!data || !data.address) {
      return false;
    }

    currentLocation = {
      address: data.address,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      type: data.type || "manual",
      updatedAt: new Date().toISOString()
    };

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(currentLocation)
    );

    updateLocationDisplay();

    window.dispatchEvent(new CustomEvent("haatnova:locationChanged", {
      detail: currentLocation
    }));

    return true;
  }

  function getLocation() {
    return currentLocation || getSavedLocation();
  }

  function updateLocationDisplay() {
    const location = getLocation();

    const display = document.getElementById("locationText");

    if (display && location) {
      display.textContent = "📍 " + location.address + " ⌄";
    }
  }

  function setManualLocation(address) {
    address = String(address || "").trim();

    if (address.length < 3) {
      showMessage("সঠিক ঠিকানা লিখুন");
      return false;
    }

    saveLocation({
      address,
      type: "manual"
    });

    showMessage("ডেলিভারি লোকেশন সংরক্ষণ হয়েছে");

    return true;
  }

  function getGPSLocation() {

    if (!navigator.geolocation) {
      showMessage("আপনার ডিভাইসে GPS সমর্থিত নয়");
      return;
    }

    showMessage("আপনার GPS লোকেশন নেওয়া হচ্ছে...");

    navigator.geolocation.getCurrentPosition(

      async position => {

        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        let address = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
            {
              headers: {
                "Accept": "application/json"
              }
            }
          );

          if (response.ok) {
            const result = await response.json();

            if (result.display_name) {
              address = result.display_name;
            }
          }

        } catch (error) {
          console.warn("Address lookup unavailable:", error);
        }

        saveLocation({
          address,
          latitude,
          longitude,
          type: "gps"
        });

        showMessage("GPS লোকেশন সংরক্ষণ হয়েছে");

      },

      error => {

        const messages = {
          1: "GPS ব্যবহারের অনুমতি দিন",
          2: "বর্তমান লোকেশন পাওয়া যাচ্ছে না",
          3: "GPS অনুরোধের সময় শেষ হয়েছে"
        };

        showMessage(
          messages[error.code] || "লোকেশন পাওয়া যায়নি"
        );

      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }

    );
  }

  function clearLocation() {
    localStorage.removeItem(STORAGE_KEY);
    currentLocation = null;

    const display = document.getElementById("locationText");

    if (display) {
      display.textContent = "📍 লোকেশন দিন ⌄";
    }

    window.dispatchEvent(new Event("haatnova:locationChanged"));

    showMessage("লোকেশন মুছে ফেলা হয়েছে");
  }

  function showMessage(message) {

    if (typeof window.toast === "function") {
      window.toast(message);
      return;
    }

    let box = document.getElementById("hnLocationMessage");

    if (!box) {
      box = document.createElement("div");
      box.id = "hnLocationMessage";

      box.style.cssText = `
        position:fixed;
        bottom:85px;
        left:50%;
        transform:translateX(-50%);
        background:#173d2e;
        color:white;
        padding:12px 18px;
        border-radius:12px;
        z-index:9999;
        font-size:13px;
        max-width:90%;
        text-align:center;
      `;

      document.body.appendChild(box);
    }

    box.textContent = message;
    box.style.display = "block";

    clearTimeout(box.timer);

    box.timer = setTimeout(() => {
      box.style.display = "none";
    }, 3000);
  }

  function init() {

    currentLocation = getSavedLocation();

    updateLocationDisplay();

    const locationButton = document.getElementById("locationBtn");

    if (locationButton) {
      locationButton.addEventListener("click", () => {
        if (typeof window.openLocation === "function") {
          window.openLocation();
        }
      });
    }

  }

  return {
    init,
    getLocation,
    saveLocation,
    setManualLocation,
    getGPSLocation,
    clearLocation,
    updateLocationDisplay
  };

})();

/* GLOBAL ACCESS */

window.HNLocation = HNLocation;

window.getGPSLocation = () => HNLocation.getGPSLocation();

window.setDeliveryLocation = address =>
  HNLocation.setManualLocation(address);

window.getDeliveryLocation = () =>
  HNLocation.getLocation();

document.addEventListener("DOMContentLoaded", () => {
  HNLocation.init();
});
