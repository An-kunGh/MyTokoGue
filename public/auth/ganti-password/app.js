// public/auth/ganti-password/app.js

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

  // Check if password reset flow parameters are complete
  const verifyEmail = sessionStorage.getItem("verify_email");
  const verifyIdUser = sessionStorage.getItem("verify_idUser");
  const verifyResetToken = sessionStorage.getItem("verify_resetToken");

  if (!verifyEmail || !verifyIdUser || !verifyResetToken) {
    // If flow is incomplete, redirect back to profile page
    window.location.href = "/user/profile/index.html";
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

  // 4. Alert Helpers
  const resetAlert = document.getElementById("reset-alert");

  function showAlert(message, type = "error") {
    if (resetAlert) {
      resetAlert.textContent = message;
      resetAlert.className = `alert-box ${type}`;
      resetAlert.style.display = "block";
    }
  }

  function hideAlert() {
    if (resetAlert) {
      resetAlert.style.display = "none";
      resetAlert.textContent = "";
    }
  }

  // 5. Password Visibility Toggler
  const toggleButtons = document.querySelectorAll(".toggle-password-btn");
  toggleButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const passwordInput = document.getElementById(targetId);
      
      if (passwordInput) {
        if (passwordInput.type === "password") {
          passwordInput.type = "text";
          btn.textContent = "🙈";
          btn.setAttribute("aria-label", "Sembunyikan password");
        } else {
          passwordInput.type = "password";
          btn.textContent = "👁️";
          btn.setAttribute("aria-label", "Tampilkan password");
        }
      }
    });
  });

  // 6. Handle Form Submission
  const formResetPassword = document.getElementById("form-reset-password");
  const btnSubmitPassword = document.getElementById("btn-submit-password");

  if (formResetPassword) {
    formResetPassword.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      const newPassword = document.getElementById("new-password").value;
      const confirmPassword = document.getElementById("confirm-password").value;

      // Front-end validations
      if (newPassword.length < 6) {
        showAlert("Password baru minimal harus terdiri dari 6 karakter.", "error");
        return;
      }

      if (newPassword !== confirmPassword) {
        showAlert("Konfirmasi password baru tidak cocok. Silakan ulangi dengan benar.", "error");
        return;
      }

      if (btnSubmitPassword) {
        btnSubmitPassword.disabled = true;
        btnSubmitPassword.textContent = "Menyimpan...";
      }

      try {
        const response = await fetch(`/api/forgot-password/reset/${verifyIdUser}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: verifyEmail,
            resetToken: verifyResetToken,
            newPassword: newPassword
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal mengubah password.");
        }

        showAlert("Password Anda berhasil diperbarui! Mengarahkan kembali ke Profil...", "success");

        // Clear all temporary verification sessions
        sessionStorage.removeItem("verify_email");
        sessionStorage.removeItem("verify_idUser");
        sessionStorage.removeItem("verify_resetToken");
        sessionStorage.removeItem("dev_otp");

        // Redirect back to profile page
        setTimeout(() => {
          window.location.href = "/user/profile/index.html";
        }, 1500);

      } catch (err) {
        showAlert(err.message, "error");
        if (btnSubmitPassword) {
          btnSubmitPassword.disabled = false;
          btnSubmitPassword.textContent = "Simpan Password";
        }
      }
    });
  }

  // 7. Sidebar Logout Button
  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("user");
      window.location.href = "/";
    });
  }
});
