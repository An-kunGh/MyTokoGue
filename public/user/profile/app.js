// public/user/profile/app.js

document.addEventListener("DOMContentLoaded", () => {
  // 1. Verify User Session
  const savedUser = localStorage.getItem("user");
  if (!savedUser) {
    // If not logged in, redirect to login page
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

  // 3. Populate Header Elements
  const profileInitials = document.querySelector(".profile-initials");
  const profileBadge = document.querySelector(".profile-badge");
  if (profileInitials) {
    profileInitials.textContent = initials;
  }
  if (profileBadge && user.namaUser) {
    profileBadge.title = user.namaUser;
  }

  // 4. Populate Sidebar User Card
  const sidebarAvatar = document.querySelector(".sidebar-user-card .avatar-circle");
  const sidebarName = document.querySelector(".sidebar-user-card .user-display-name");
  const sidebarEmail = document.querySelector(".sidebar-user-card .user-display-email");
  if (sidebarAvatar) sidebarAvatar.textContent = initials;
  if (sidebarName) sidebarName.textContent = user.namaUser || "User MyTokoGue";
  if (sidebarEmail) sidebarEmail.textContent = user.email || "-";

  // 5. Populate Card 1: Profile Identity Section
  const cardAvatar = document.querySelector("#photo-card .avatar-large");
  const cardName = document.querySelector("#photo-card .user-full-name");
  const cardRole = document.querySelector("#photo-card .user-role-badge");
  if (cardAvatar) cardAvatar.textContent = initials;
  if (cardName) cardName.textContent = user.namaUser || "User MyTokoGue";
  if (cardRole && user.role) {
    cardRole.textContent = user.role.charAt(0).toUpperCase() + user.role.slice(1);
  }

  // 6. Populate Card 2: Personal Information Form
  const firstNameInput = document.getElementById("input-first-name");
  const lastNameInput = document.getElementById("input-last-name");
  const emailInput = document.getElementById("input-email");
  const phoneInput = document.getElementById("input-phone");

  if (user.namaUser) {
    const names = user.namaUser.trim().split(" ");
    const firstName = names[0] || "";
    const lastName = names.slice(1).join(" ") || "";
    if (firstNameInput) firstNameInput.value = firstName;
    if (lastNameInput) lastNameInput.value = lastName;
  }
  if (emailInput) {
    emailInput.value = user.email || "";
  }
  if (phoneInput) {
    phoneInput.value = user.noTelepon || "";
  }

  // 7. Populate Card 3: Address Details
  const addressContainer = document.querySelector(".address-details-box");

  function renderAddressDetails() {
    if (!addressContainer) return;

    let addressObj = null;
    try {
      if (user.alamatPengiriman && user.alamatPengiriman.trim().startsWith("{")) {
        addressObj = JSON.parse(user.alamatPengiriman);
      }
    } catch (e) {
      console.error("Failed to parse address JSON:", e);
    }

    if (addressObj) {
      addressContainer.innerHTML = `
        <h3 class="recipient-name">${addressObj.recipientName || user.namaUser} · <span class="recipient-phone">${addressObj.phone || user.noTelepon || "-"}</span></h3>
        <p class="address-line">${addressObj.fullAddress}</p>
        <p class="address-line">${addressObj.district}, ${addressObj.city}, ${addressObj.province}, ${addressObj.postalCode}</p>
      `;
    } else {
      addressContainer.innerHTML = `
        <h3 class="recipient-name">${user.namaUser || "User"} · <span class="recipient-phone">${user.noTelepon || "-"}</span></h3>
      `;

      if (user.alamatPengiriman && user.alamatPengiriman.trim() !== "") {
        // Split the address line if it's long, or just render it
        const rawAddress = user.alamatPengiriman.trim();
        const parts = rawAddress.split(", ");

        if (parts.length > 2) {
          const mid = Math.ceil(parts.length / 2);
          const line1 = parts.slice(0, mid).join(", ");
          const line2 = parts.slice(mid).join(", ");

          const p1 = document.createElement("p");
          p1.className = "address-line";
          p1.textContent = line1;

          const p2 = document.createElement("p");
          p2.className = "address-line";
          p2.textContent = line2;

          addressContainer.appendChild(p1);
          addressContainer.appendChild(p2);
        } else {
          const p = document.createElement("p");
          p.className = "address-line";
          p.textContent = rawAddress;
          addressContainer.appendChild(p);
        }
      } else {
        const p = document.createElement("p");
        p.className = "address-line";
        p.style.color = "var(--text-gray-light)";
        p.style.fontStyle = "italic";
        p.textContent = "Alamat pengiriman belum diisi. Silakan tambahkan alamat pengiriman Anda.";
        addressContainer.appendChild(p);
      }
    }
  }

  // Render on initial load
  renderAddressDetails();

  // 10. Handle Form Submission to update details
  const personalInfoForm = document.getElementById("form-personal-info");
  const profileAlert = document.getElementById("profile-alert");

  function showProfileAlert(message, type = "error") {
    if (profileAlert) {
      profileAlert.textContent = message;
      profileAlert.className = `alert-box ${type}`;
      profileAlert.style.display = "block";
    }
  }

  function hideProfileAlert() {
    if (profileAlert) {
      profileAlert.style.display = "none";
      profileAlert.textContent = "";
    }
  }

  if (personalInfoForm) {
    personalInfoForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideProfileAlert();

      const firstName = firstNameInput.value.trim();
      const lastName = lastNameInput.value.trim();
      const namaUser = `${firstName} ${lastName}`.trim();
      const noTelepon = phoneInput.value.trim();

      if (!namaUser) {
        showProfileAlert("Nama tidak boleh kosong.", "error");
        return;
      }

      const saveBtn = document.getElementById("btn-save");
      const originalSaveText = saveBtn ? saveBtn.textContent : "Simpan";
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Menyimpan...";
      }

      try {
        const response = await fetch(`/api/users/${user.idUser}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ namaUser, noTelepon })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal memperbarui profil.");
        }

        // Update local session data
        localStorage.setItem("user", JSON.stringify(data.user));
        user = data.user;

        // Re-calculate initials and refresh displays
        const newInitials = getInitials(user.namaUser);

        if (profileInitials) profileInitials.textContent = newInitials;
        if (profileBadge) profileBadge.title = user.namaUser;
        if (sidebarAvatar) sidebarAvatar.textContent = newInitials;
        if (sidebarName) sidebarName.textContent = user.namaUser;
        if (cardAvatar) cardAvatar.textContent = newInitials;
        if (cardName) cardName.textContent = user.namaUser;

        // Re-render address box
        renderAddressDetails();

        showProfileAlert("Profil berhasil diperbarui!", "success");
        setTimeout(hideProfileAlert, 3000);

      } catch (err) {
        showProfileAlert(err.message, "error");
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = originalSaveText;
        }
      }
    });
  }

  const cancelBtn = document.getElementById("btn-cancel");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      hideProfileAlert();
      // Restore form values to stored user session
      const names = user.namaUser.trim().split(" ");
      const firstName = names[0] || "";
      const lastName = names.slice(1).join(" ") || "";
      if (firstNameInput) firstNameInput.value = firstName;
      if (lastNameInput) lastNameInput.value = lastName;
      if (phoneInput) phoneInput.value = user.noTelepon || "";
    });
  }

  // 8. Handle Logout Action
  const logoutBtn = document.getElementById("btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      // Clear localStorage
      localStorage.removeItem("user");
      // Redirect to login page
      window.location.href = "/";
    });
  }

  // 9. Handle Ganti Password Redirect
  const changePasswordBtn = document.getElementById("btn-change-password");
  if (changePasswordBtn) {
    changePasswordBtn.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = "/auth/verify-email/index.html";
    });
  }

  // 10. Handle Ganti Nomor Telepon Redirect
  const changePhoneBtn = document.getElementById("btn-change-phone");
  if (changePhoneBtn) {
    changePhoneBtn.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = "/user/profile/ganti-nomor/index.html";
    });
  }

  // Update Cart Badge Count from localStorage
  function initCartBadge() {
    const cartBtn = document.querySelector(".cart-btn");
    if (!cartBtn) return;
    
    const savedUser = localStorage.getItem("user");
    if (!savedUser) return;
    
    let user;
    try {
      user = JSON.parse(savedUser);
    } catch (e) {
      return;
    }
    
    cartBtn.style.position = "relative";
    let headerBadge = cartBtn.querySelector(".cart-badge-count");
    if (!headerBadge) {
      headerBadge = document.createElement("span");
      headerBadge.className = "cart-badge-count";
      headerBadge.style.cssText = `
        position: absolute;
        top: -5px;
        right: -5px;
        background: #EF4444;
        color: white;
        border-radius: 50%;
        font-size: 10px;
        width: 18px;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        box-shadow: 0 2px 4px rgba(0,0,0,0.15);
        transition: all 0.3s ease;
      `;
      cartBtn.appendChild(headerBadge);
    }
    
    headerBadge.textContent = localStorage.getItem("cartCount") || "0";

    fetch(`/api/keranjang/${user.idUser}`)
      .then(r => r.json())
      .then(data => {
        const totalQty = (data.items || []).reduce((sum, item) => sum + item.jumlah, 0);
        localStorage.setItem("cartCount", totalQty);
        headerBadge.textContent = totalQty;
      })
      .catch(err => console.error("Error loading cart count:", err));
  }

  initCartBadge();
});
