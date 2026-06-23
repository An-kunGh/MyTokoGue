// public/admin/profile/ganti-password/app.js

document.addEventListener("DOMContentLoaded", () => {
  // 1. Verify Admin Session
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

  // Verify role is admin
  if (user.role !== "admin") {
    window.location.href = "/user/dashboard/index.html";
    return;
  }

  // 2. Helper to get initials
  function getInitials(name) {
    if (!name) return "AD";
    const names = name.trim().split(" ");
    let initials = "";
    if (names.length > 0) {
      initials += names[0].charAt(0).toUpperCase();
    }
    if (names.length > 1) {
      initials += names[names.length - 1].charAt(0).toUpperCase();
    }
    return initials || "AD";
  }

  const initials = getInitials(user.namaUser);

  // 3. Populate Header & Sidebar Elements
  const profileInitials = document.querySelector(".profile-initials");
  if (profileInitials) profileInitials.textContent = initials;

  const sidebarAvatar = document.querySelector(".sidebar-user-card .avatar-circle");
  const sidebarName = document.querySelector(".sidebar-user-card .user-display-name");
  const sidebarEmail = document.querySelector(".sidebar-user-card .user-display-email");
  if (sidebarAvatar) sidebarAvatar.textContent = initials;
  if (sidebarName) sidebarName.textContent = user.namaUser || "Admin MyTokoGue";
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

  const maskedEmail = maskEmail(user.email);
  const maskedEmailText = document.getElementById("masked-email-text");
  const otpEmailDisplay = document.getElementById("otp-email-display");
  if (maskedEmailText) maskedEmailText.textContent = maskedEmail;
  if (otpEmailDisplay) otpEmailDisplay.textContent = maskedEmail;

  // 5. State Variables for wizard
  let verifyEmail = user.email;
  let verifyIdUser = user.idUser;
  let verifyResetToken = null;
  let countdownInterval = null;
  const timerDuration = 5 * 60; // 5 minutes in seconds

  // DOM Selectors
  const stepNode1 = document.getElementById("step-node-1");
  const stepNode2 = document.getElementById("step-node-2");
  const stepNode3 = document.getElementById("step-node-3");

  const panelStep1 = document.getElementById("panel-step1");
  const panelStep2 = document.getElementById("panel-step2");
  const panelStep3 = document.getElementById("panel-step3");

  const wizardAlert = document.getElementById("wizard-alert");

  // Step 1 selectors
  const formStep1 = document.getElementById("form-step1");
  const btnSubmitStep1 = document.getElementById("btn-submit-step1");

  // Step 2 selectors
  const formStep2 = document.getElementById("form-step2");
  const otpInputs = document.querySelectorAll(".otp-digit-input");
  const countdownTimer = document.getElementById("countdown-timer");
  const btnResendOtp = document.getElementById("btn-resend-otp");
  const btnSubmitStep2 = document.getElementById("btn-submit-step2");

  // Step 3 selectors
  const formStep3 = document.getElementById("form-step3");
  const btnSubmitStep3 = document.getElementById("btn-submit-step3");

  function showAlert(message, type = "error") {
    if (wizardAlert) {
      wizardAlert.textContent = message;
      wizardAlert.className = `alert-box ${type}`;
      wizardAlert.style.display = "block";
    }
  }

  function hideAlert() {
    if (wizardAlert) {
      wizardAlert.style.display = "none";
      wizardAlert.textContent = "";
    }
  }

  // 6. Submit Step 1: Request OTP email
  if (formStep1) {
    formStep1.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      if (!verifyEmail) {
        showAlert("Email tidak ditemukan pada sesi akun Anda.", "error");
        return;
      }

      btnSubmitStep1.disabled = true;
      btnSubmitStep1.textContent = "Mengirim...";

      try {
        const response = await fetch(`/api/forgot-password/verify-email/${verifyIdUser}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: verifyEmail })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Gagal memproses verifikasi email.");
        }

        // Store temporary sessions
        sessionStorage.setItem("verify_email", verifyEmail);
        sessionStorage.setItem("verify_idUser", verifyIdUser);
        if (data.devOtp) {
          sessionStorage.setItem("dev_otp", data.devOtp);
        }

        showAlert("Email terverifikasi! Kode OTP telah dikirim.", "success");
        setTimeout(hideAlert, 3000);

        // Update stepper nodes
        stepNode1.classList.remove("active");
        stepNode1.classList.add("completed");
        const step1Num = stepNode1.querySelector(".step-number");
        if (step1Num) step1Num.textContent = "✓";

        stepNode2.classList.add("active");

        // Transition panels
        panelStep1.style.display = "none";
        panelStep2.style.display = "flex";

        // Reset inputs and focus the first OTP digit
        otpInputs.forEach(inp => inp.value = "");
        if (otpInputs[0]) otpInputs[0].focus();

        // Start countdown timer
        startCountdown();

      } catch (err) {
        showAlert(err.message, "error");
      } finally {
        btnSubmitStep1.disabled = false;
        btnSubmitStep1.textContent = "Kirim Kode Verifikasi";
      }
    });
  }

  // 7. OTP Timer Countdown Logic
  function startCountdown() {
    if (countdownInterval) clearInterval(countdownInterval);

    btnResendOtp.disabled = true;
    let timeRemaining = timerDuration;

    otpInputs.forEach(input => {
      input.disabled = false;
      input.classList.remove("disabled-style");
    });
    if (btnSubmitStep2) btnSubmitStep2.disabled = false;

    updateTimerDisplay(timeRemaining);

    countdownInterval = setInterval(() => {
      timeRemaining--;
      updateTimerDisplay(timeRemaining);

      if (timeRemaining <= 0) {
        clearInterval(countdownInterval);

        countdownTimer.textContent = "00:00";
        btnResendOtp.disabled = false;
        if (btnSubmitStep2) btnSubmitStep2.disabled = true;

        otpInputs.forEach(input => {
          input.disabled = true;
        });

        showAlert("Kode OTP telah kedaluwarsa. Silakan kirim ulang kode baru.", "error");
      }
    }, 1000);
  }

  function updateTimerDisplay(seconds) {
    if (!countdownTimer) return;
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    countdownTimer.textContent = `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  // 8. Resend OTP Button Handler
  if (btnResendOtp) {
    btnResendOtp.addEventListener("click", async () => {
      hideAlert();
      btnResendOtp.disabled = true;
      btnResendOtp.textContent = "Mengirim...";

      try {
        const response = await fetch(`/api/forgot-password/verify-email/${verifyIdUser}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: verifyEmail })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Gagal mengirim ulang kode OTP.");
        }

        if (data.devOtp) {
          sessionStorage.setItem("dev_otp", data.devOtp);
        } else {
          sessionStorage.removeItem("dev_otp");
        }

        showAlert("Kode OTP baru berhasil dikirim!", "success");
        setTimeout(hideAlert, 4000);

        // Reset inputs and focus
        otpInputs.forEach(inp => {
          inp.value = "";
          inp.classList.remove("filled");
        });
        if (otpInputs[0]) otpInputs[0].focus();

        // Restart timer
        startCountdown();

      } catch (err) {
        showAlert(err.message, "error");
      } finally {
        btnResendOtp.disabled = false;
        btnResendOtp.textContent = "Kirim Ulang Kode";
      }
    });
  }

  // 9. OTP Keyboard Navigation & Paste
  otpInputs.forEach((input, index) => {
    const updateFilledClass = () => {
      if (input.value !== "") {
        input.classList.add("filled");
      } else {
        input.classList.remove("filled");
      }
    };

    input.addEventListener("input", (e) => {
      const cleanVal = e.target.value.replace(/[^0-9]/g, "");
      e.target.value = cleanVal;
      updateFilledClass();

      if (cleanVal !== "" && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace") {
        if (input.value === "" && index > 0) {
          const prevInput = otpInputs[index - 1];
          prevInput.value = "";
          prevInput.classList.remove("filled");
          prevInput.focus();
        } else {
          input.value = "";
          updateFilledClass();
        }
        e.preventDefault();
      } else if (e.key === "ArrowLeft" && index > 0) {
        otpInputs[index - 1].focus();
      } else if (e.key === "ArrowRight" && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener("focus", () => {
      input.select();
    });

    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const clipboardText = (e.clipboardData || window.clipboardData).getData("text").trim();
      const numericDigits = clipboardText.replace(/[^0-9]/g, "");

      if (numericDigits.length > 0) {
        let currentIdx = index;
        if (numericDigits.length === 6) {
          currentIdx = 0;
        }

        for (let i = 0; i < numericDigits.length && currentIdx < otpInputs.length; i++) {
          otpInputs[currentIdx].value = numericDigits[i];
          otpInputs[currentIdx].classList.add("filled");
          currentIdx++;
        }

        const focusIdx = Math.min(currentIdx, otpInputs.length - 1);
        otpInputs[focusIdx].focus();
      }
    });
  });

  // 10. Submit Step 2: Verify OTP
  if (formStep2) {
    formStep2.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      const otpCode = Array.from(otpInputs).map(inp => inp.value.trim()).join("");
      if (otpCode.length !== 6) {
        showAlert("Silakan masukkan 6 digit kode OTP secara lengkap.", "error");
        return;
      }

      btnSubmitStep2.disabled = true;
      btnSubmitStep2.textContent = "Verifikasi...";

      try {
        const response = await fetch(`/api/forgot-password/verify-otp/${verifyIdUser}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: verifyEmail,
            otp: otpCode
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Kode OTP tidak valid atau kedaluwarsa.");
        }

        // Store resetToken
        verifyResetToken = data.resetToken;
        sessionStorage.setItem("verify_resetToken", verifyResetToken);

        clearInterval(countdownInterval);

        showAlert("OTP berhasil diverifikasi!", "success");
        setTimeout(hideAlert, 3000);

        // Update stepper nodes
        stepNode2.classList.remove("active");
        stepNode2.classList.add("completed");
        const step2Num = stepNode2.querySelector(".step-number");
        if (step2Num) step2Num.textContent = "✓";

        stepNode3.classList.add("active");

        // Transition panels
        panelStep2.style.display = "none";
        panelStep3.style.display = "flex";

      } catch (err) {
        showAlert(err.message, "error");
      } finally {
        btnSubmitStep2.disabled = false;
        btnSubmitStep2.textContent = "Verifikasi Kode";
      }
    });
  }

  // 11. Password Visibility Toggle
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

  // 12. Submit Step 3: Save New Password
  if (formStep3) {
    formStep3.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      const newPassword = document.getElementById("new-password").value;
      const confirmPassword = document.getElementById("confirm-password").value;

      if (newPassword.length < 6) {
        showAlert("Password baru minimal harus terdiri dari 6 karakter.", "error");
        return;
      }

      if (newPassword !== confirmPassword) {
        showAlert("Konfirmasi password baru tidak cocok. Silakan ulangi dengan benar.", "error");
        return;
      }

      btnSubmitStep3.disabled = true;
      btnSubmitStep3.textContent = "Menyimpan...";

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

        showAlert("Password Anda berhasil diperbarui! Mengarahkan kembali...", "success");

        // Clean temporary storage
        sessionStorage.removeItem("verify_email");
        sessionStorage.removeItem("verify_idUser");
        sessionStorage.removeItem("verify_resetToken");
        sessionStorage.removeItem("dev_otp");

        setTimeout(() => {
          window.location.href = "../index.html";
        }, 1500);

      } catch (err) {
        showAlert(err.message, "error");
      } finally {
        btnSubmitStep3.disabled = false;
        btnSubmitStep3.textContent = "Simpan Password";
      }
    });
  }

  // 13. Sidebar Logout Button
  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("user");
      window.location.href = "/";
    });
  }
});
