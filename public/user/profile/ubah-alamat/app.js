// public/user/profile/ubah-alamat/app.js

document.addEventListener("DOMContentLoaded", () => {
  // 1. Verify User Session
  const savedUser = localStorage.getItem("user");
  if (!savedUser) {
    window.location.href = "/";
    return;
  }

  let user = {};
  try {
    user = JSON.parse(savedUser);
  } catch (error) {
    console.error("Error parsing user data:", error);
    window.location.href = "/";
    return;
  }

  // 2. Helper to get initials
  function getInitials(name) {
    if (!name) return "MT";
    const names = name.trim().split(" ");
    let initials = "";
    if (names.length > 0) {
      initials += names[0].charAt(0).toUpperCase();
    }
    if (names.length > 1) {
      initials += names[names.length - 1].charAt(0).toUpperCase();
    }
    return initials || "MT";
  }

  const initials = getInitials(user.namaUser);

  // 3. Populate Header & Sidebar Elements
  const profileInitials = document.querySelector(".profile-initials");
  if (profileInitials) profileInitials.textContent = initials;

  const sidebarAvatar = document.querySelector(".sidebar-user-card .avatar-circle");
  const sidebarName = document.querySelector(".sidebar-user-card .user-display-name");
  const sidebarEmail = document.querySelector(".sidebar-user-card .user-display-email");
  if (sidebarAvatar) sidebarAvatar.textContent = initials;
  if (sidebarName) sidebarName.textContent = user.namaUser || "User MyTokoGue";
  if (sidebarEmail) sidebarEmail.textContent = user.email || "-";

  // 4. Form and Alerts DOM Selectors
  const formEditAddress = document.getElementById("form-edit-address");
  const recipientNameInput = document.getElementById("input-recipient-name");
  const phoneInput = document.getElementById("input-phone");
  const provinceSelect = document.getElementById("select-province");
  const citySelect = document.getElementById("select-city");
  const districtSelect = document.getElementById("select-district");
  const postalCodeInput = document.getElementById("input-postal-code");
  const addressTextarea = document.getElementById("textarea-address");
  
  const latInput = document.getElementById("input-lat");
  const lngInput = document.getElementById("input-lng");
  
  const indicatorRecipientName = document.getElementById("indicator-recipient-name");
  const addressAlert = document.getElementById("address-alert");

  function showAlert(message, type = "error") {
    if (addressAlert) {
      addressAlert.textContent = message;
      addressAlert.className = `alert-box ${type}`;
      addressAlert.style.display = "block";
    }
  }

  function hideAlert() {
    if (addressAlert) {
      addressAlert.style.display = "none";
      addressAlert.textContent = "";
    }
  }

  // 5. Pre-fill structured values from stored user session
  let parsedAddress = null;
  if (user.alamatPengiriman && user.alamatPengiriman.trim() !== "") {
    try {
      if (user.alamatPengiriman.trim().startsWith("{")) {
        parsedAddress = JSON.parse(user.alamatPengiriman);
      }
    } catch (e) {
      console.error("Could not parse alamatPengiriman as JSON:", e);
    }
  }

  // Set default form values
  if (parsedAddress) {
    recipientNameInput.value = parsedAddress.recipientName || user.namaUser || "";
    phoneInput.value = parsedAddress.phone || user.noTelepon || "";
    
    // Select values
    if (parsedAddress.province) provinceSelect.value = parsedAddress.province;
    if (parsedAddress.city) citySelect.value = parsedAddress.city;
    if (parsedAddress.district) districtSelect.value = parsedAddress.district;
    
    postalCodeInput.value = parsedAddress.postalCode || "";
    addressTextarea.value = parsedAddress.fullAddress || "";
    
    if (parsedAddress.lat) latInput.value = parsedAddress.lat;
    if (parsedAddress.lng) lngInput.value = parsedAddress.lng;
  } else {
    // Fallback values for legacy plain text addresses
    recipientNameInput.value = user.namaUser || "";
    phoneInput.value = user.noTelepon || "";
    addressTextarea.value = user.alamatPengiriman || "";
  }

  // Set indicator recipient name
  indicatorRecipientName.textContent = recipientNameInput.value || user.namaUser || "-";
  recipientNameInput.addEventListener("input", () => {
    indicatorRecipientName.textContent = recipientNameInput.value.trim() || user.namaUser || "-";
  });

  // 6. Initialize Leaflet Map (Surabaya default fallback)
  let mapLat = parseFloat(latInput.value) || -7.2575;
  let mapLng = parseFloat(lngInput.value) || 112.7521;

  const map = L.map("leaflet-map").setView([mapLat, mapLng], 13);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a>'
  }).addTo(map);

  // Setup draggable marker pin
  const marker = L.marker([mapLat, mapLng], {
    draggable: true
  }).addTo(map);

  // Event handler for dragging marker
  marker.on("dragend", () => {
    const position = marker.getLatLng();
    latInput.value = position.lat.toFixed(6);
    lngInput.value = position.lng.toFixed(6);
  });

  // Event handler for clicking map to move pin
  map.on("click", (e) => {
    const position = e.latlng;
    marker.setLatLng(position);
    latInput.value = position.lat.toFixed(6);
    lngInput.value = position.lng.toFixed(6);
  });

  // 7. Geolocation (GPS) integration
  const btnGps = document.getElementById("btn-gps");
  if (btnGps) {
    btnGps.addEventListener("click", () => {
      hideAlert();
      btnGps.disabled = true;
      btnGps.textContent = "📍 Mencari lokasi...";

      if (!navigator.geolocation) {
        showAlert("Geolocation tidak didukung oleh browser Anda.", "error");
        btnGps.disabled = false;
        btnGps.textContent = "📍 Pakai Lokasi saat ini";
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const gpsLat = position.coords.latitude;
          const gpsLng = position.coords.longitude;

          // Update inputs
          latInput.value = gpsLat.toFixed(6);
          lngInput.value = gpsLng.toFixed(6);

          // Update map and marker
          marker.setLatLng([gpsLat, gpsLng]);
          map.setView([gpsLat, gpsLng], 15);

          showAlert("Koordinat GPS didapatkan. Sedang mendeteksi alamat otomatis...", "success");

          // Reverse geocode to get details
          try {
            const revRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${gpsLat}&lon=${gpsLng}&zoom=18&addressdetails=1`);
            const addressData = await revRes.json();

            if (addressData && addressData.address) {
              const addr = addressData.address;

              const province = addr.state || addr.region || "";
              const city = addr.city || addr.regency || addr.municipality || addr.county || "";
              const district = addr.city_district || addr.suburb || addr.district || "";
              const postalCode = addr.postcode || "";

              const road = addr.road || "";
              const village = addr.village || addr.suburb || addr.neighbourhood || "";
              const fullAddress = [road, village].filter(Boolean).join(", ") || addressData.display_name || "";

              // Helper to set select options or add dynamically
              function selectOrAddOption(selectElement, val) {
                if (!val) return;
                let exists = false;
                for (let i = 0; i < selectElement.options.length; i++) {
                  if (selectElement.options[i].value.toLowerCase() === val.toLowerCase()) {
                    selectElement.selectedIndex = i;
                    exists = true;
                    break;
                  }
                }
                if (!exists) {
                  const opt = document.createElement("option");
                  opt.value = val;
                  opt.textContent = val;
                  selectElement.appendChild(opt);
                  selectElement.value = val;
                }
              }

              // Autofill
              selectOrAddOption(provinceSelect, province);
              selectOrAddOption(citySelect, city);
              selectOrAddOption(districtSelect, district);
              if (postalCode) postalCodeInput.value = postalCode;
              if (fullAddress) addressTextarea.value = fullAddress;

              showAlert("Berhasil memosisikan pin peta & mengisi detail alamat otomatis dari GPS!", "success");
            } else {
              showAlert("Berhasil memosisikan pin peta, tetapi gagal mendeteksi detail alamat.", "success");
            }
          } catch (geocodingErr) {
            console.error("Reverse geocoding error:", geocodingErr);
            showAlert("Berhasil memosisikan pin peta, tetapi gagal menghubungi pencari alamat otomatis.", "success");
          } finally {
            setTimeout(hideAlert, 5000);
            btnGps.disabled = false;
            btnGps.textContent = "📍 Pakai Lokasi saat ini";
          }
        },
        (error) => {
          console.error("GPS error:", error);
          showAlert("Gagal mendapatkan lokasi GPS Anda. Pastikan izin lokasi aktif.", "error");
          btnGps.disabled = false;
          btnGps.textContent = "📍 Pakai Lokasi saat ini";
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  // 8. Handle Form Submit - Save structured shipping address
  if (formEditAddress) {
    formEditAddress.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      const btnSave = document.getElementById("btn-save-address");
      if (btnSave) {
        btnSave.disabled = true;
        btnSave.textContent = "Menyimpan...";
      }

      const payload = {
        recipientName: recipientNameInput.value.trim(),
        phone: phoneInput.value.trim(),
        province: provinceSelect.value,
        city: citySelect.value,
        district: districtSelect.value,
        postalCode: postalCodeInput.value.trim(),
        fullAddress: addressTextarea.value.trim(),
        lat: latInput.value,
        lng: lngInput.value
      };

      try {
        const response = await fetch(`/api/users/${user.idUser}/address`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal memperbarui alamat pengiriman.");
        }

        // Update local session
        localStorage.setItem("user", JSON.stringify(data.user));
        
        showAlert("Alamat pengiriman berhasil diperbarui!", "success");

        // Redirect back to profile page
        setTimeout(() => {
          window.location.href = "/user/profile/index.html";
        }, 1500);

      } catch (err) {
        showAlert(err.message, "error");
        if (btnSave) {
          btnSave.disabled = false;
          btnSave.textContent = "Simpan Perubahan";
        }
      }
    });
  }

  // 9. Handle Cancel Back button
  const btnCancelBack = document.getElementById("btn-cancel-back");
  if (btnCancelBack) {
    btnCancelBack.addEventListener("click", () => {
      window.location.href = "/user/profile/index.html";
    });
  }

  // 10. Handle Logout Action
  const logoutBtn = document.getElementById("btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("user");
      window.location.href = "/";
    });
  }
});
