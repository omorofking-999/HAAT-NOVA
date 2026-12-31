/* =========================================
   HAATNOVA LOCATION SYSTEM
   File: location.js
   Connected with app.js
========================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "haatnova_location";
  const GPS_KEY = "haatnova_gps";

  let currentLocation = null;

  function message(text) {
    if (typeof window.toast === "function") {
      window.toast(text);
    } else {
      console.log(text);
    }
  }

  function getSavedLocation() {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      if (!value) return null;

      try {
        const parsed = JSON.parse(value);
        if (parsed && typeof parsed === "object") {
          return parsed;
        }
      } catch (_) {}

      return {
        address: value,
        type: "manual"
      };
    } catch (error) {
      return null;
    }
  }

  function getLocation() {
    return currentLocation || getSavedLocation();
  }

  function updateLocationDisplay() {
    const location = getLocation();
    const display = document.getElementById("locationText");

    if (display) {
      display.textContent = location
        ? "📍 " + location.address + " ⌄"
        : "📍 লোকেশন দিন ⌄";
    }
  }

  function saveLocation(data) {
    if (!data || !data.address) return false;

    currentLocation = {
      address: String(data.address),
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      type: data.type || "manual",
      updatedAt: new Date().toISOString()
    };

    try {
      localStorage.setItem(
        STORAGE_KEY,
        currentLocation.address
      );

      if (data.type === "gps") {
        localStorage.setItem(
          GPS_KEY,
          JSON.stringify({
            lat: data.latitude,
            lng: data.longitude
          })
        );
      }
    } catch (error) {
      message("লোকেশন সংরক্ষণ করা যায়নি");
      return false;
    }

    updateLocationDisplay();

    window.dispatchEvent(
      new CustomEvent("haatnova:locationChanged", {
        detail: currentLocation
      })
    );

    return true;
  }

  function setManualLocation(address) {
    address = String(address || "").trim();

    if (address.length < 3) {
      message("সঠিক ঠিকানা লিখুন");
      return false;
    }

    if (saveLocation({
      address,
      type: "manual"
    })) {
      message("ডেলিভারি লোকেশন সংরক্ষণ হয়েছে");
      return true;
    }

    return false;
  }

  function getGPSLocation() {
    if (!navigator.geolocation) {
      message("আপনার ডিভাইসে GPS সমর্থিত নয়");
      return;
    }

    message("GPS লোকেশন নেওয়া হচ্ছে...");

    navigator.geolocation.getCurrentPosition(
      async position => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        let address =
          `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
          );

          if (response.ok) {
            const result = await response.json();

            if (result.display_name) {
              address = result.display_name;
            }
          }
        } catch (error) {
          console.warn("GPS address lookup unavailable", error);
        }

        saveLocation({
          address,
          latitude,
          longitude,
          type: "gps"
        });

        message("GPS লোকেশন সংরক্ষণ হয়েছে");
      },

      error => {
        const errors = {
          1: "GPS ব্যবহারের অনুমতি দিন",
          2: "বর্তমান লোকেশন পাওয়া যাচ্ছে না",
          3: "GPS অনুরোধের সময় শেষ হয়েছে"
        };

        message(
          errors[error.code] || "লোকেশন পাওয়া যায়নি"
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
    localStorage.removeItem(GPS_KEY);

    currentLocation = null;
    updateLocationDisplay();

    window.dispatchEvent(
      new Event("haatnova:locationChanged")
    );

    message("লোকেশন মুছে ফেলা হয়েছে");
  }

  function init() {
    currentLocation = getSavedLocation();
    updateLocationDisplay();
  }

  window.HNLocation = {
    init,
    getLocation,
    saveLocation,
    setManualLocation,
    getGPSLocation,
    clearLocation,
    updateLocationDisplay
  };

  // Global access
  window.setDeliveryLocation = setManualLocation;
  window.getDeliveryLocation = getLocation;

  // app.js-এর GPS ফাংশনের সঙ্গে সংযোগ
  window.getGPSLocation = getGPSLocation;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
