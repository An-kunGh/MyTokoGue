// public/auth/verify-email/app.js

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

  // 4. Handle Masked Email
  function maskEmail(email) {
    if (!email) return "";
    const parts = email.split("@");
    if (parts.length !== 2) return email;
    const name = parts[0];
    const domain = parts[1];
    if (name.length <= 2) {
      return name + "••••" + "@" + domain;
    }
    return name.charAt(0) + "••••••" + name.charAt(name.length - 1) + "@" + domain;
  }

  const maskedEmailText = document.getElementById("masked-email-text");
  if (maskedEmailText) {
    maskedEmailText.textContent = maskEmail(user.email);
  }

  // 5. Handle Form Submission & Verification
  const formVerifyEmail = document.getElementById("form-verify-email");
  const verifyAlert = document.getElementById("verify-alert");

  function showAlert(message, type = "error") {
    if (verifyAlert) {
      verifyAlert.textContent = message;
      verifyAlert.className = `alert-box ${type}`;
      verifyAlert.style.display = "block";
    }
  }

  function hideAlert() {
    if (verifyAlert) {
      verifyAlert.style.display = "none";
      verifyAlert.textContent = "";
    }
  }

  if (formVerifyEmail) {
    formVerifyEmail.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      const inputEmail = user.email;
      if (!inputEmail) {
        showAlert("Email tidak ditemukan pada sesi akun Anda.", "error");
        return;
      }

      // Call the backend API to generate OTP
      try {
        const response = await fetch(`/api/forgot-password/verify-email/${user.idUser}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: inputEmail })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal memproses verifikasi email.");
        }

        // Store OTP details in sessionStorage/localStorage for the next OTP verification step
        sessionStorage.setItem("verify_email", inputEmail);
        sessionStorage.setItem("verify_idUser", user.idUser);
        if (data.devOtp) {
          // If SMTP is not configured, we keep devOtp to ease testing
          sessionStorage.setItem("dev_otp", data.devOtp);
        }

        showAlert("Email terverifikasi! Kode OTP telah dikirim ke email Anda.", "success");
        
        // Wait and redirect to verify-otp page (Step 2)
        setTimeout(() => {
          window.location.href = "/auth/verify-otp/index.html";
        }, 1500);

      } catch (err) {
        showAlert(err.message, "error");
      }
    });
  }

  // 7. Handle Logout Action
  const logoutBtn = document.getElementById("btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("user");
      window.location.href = "/";
    });
  }
});
