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

  // 7. Populate Card 3: Address Details
  const addressContainer = document.querySelector(".address-details-box");
  if (addressContainer) {
    // Keep recipient name updated
    addressContainer.innerHTML = `
      <h3 class="recipient-name">${user.namaUser || "User"} · <span class="recipient-phone">082312345678</span></h3>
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
});
