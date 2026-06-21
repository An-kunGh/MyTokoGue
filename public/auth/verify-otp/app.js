// public/auth/verify-otp/app.js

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

  // Check if verifying email session exists
  const verifyEmail = sessionStorage.getItem("verify_email");
  const verifyIdUser = sessionStorage.getItem("verify_idUser");

  if (!verifyEmail || !verifyIdUser) {
    // If not in forgot password flow, redirect back to profile page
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

  // 4. Handle Masked Email Display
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
    maskedEmailText.textContent = maskEmail(verifyEmail);
  }

  // 5. Alert Helpers
  const otpAlert = document.getElementById("otp-alert");

  function showAlert(message, type = "error") {
    if (otpAlert) {
      otpAlert.textContent = message;
      otpAlert.className = `alert-box ${type}`;
      otpAlert.style.display = "block";
    }
  }

  function hideAlert() {
    if (otpAlert) {
      otpAlert.style.display = "none";
      otpAlert.textContent = "";
    }
  }

  // 6. Keyboard Navigation & Input Handling for 6-Digit Fields
  const otpInputs = document.querySelectorAll(".otp-digit-input");
  
  otpInputs.forEach((input, index) => {
    // Sync filled visual state
    const updateFilledClass = () => {
      if (input.value !== "") {
        input.classList.add("filled");
      } else {
        input.classList.remove("filled");
      }
    };

    // Filter to only numbers and shift focus forward
    input.addEventListener("input", (e) => {
      const cleanVal = e.target.value.replace(/[^0-9]/g, "");
      e.target.value = cleanVal;
      
      updateFilledClass();

      if (cleanVal !== "" && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    // Handle backspace shift focus backward, and arrow keys navigation
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace") {
        if (input.value === "" && index > 0) {
          const prevInput = otpInputs[index - 1];
          prevInput.value = "";
          prevInput.classList.remove("filled");
          prevInput.focus();
        } else {
          // Clear current value
          input.value = "";
          updateFilledClass();
        }
      } else if (e.key === "ArrowLeft" && index > 0) {
        otpInputs[index - 1].focus();
      } else if (e.key === "ArrowRight" && index < otpInputs.length - 1) {
        otpInputs[index + 1].focus();
      }
    });

    // Focus handler to highlight current input
    input.addEventListener("focus", () => {
      input.select();
    });

    // Clipboard paste support
    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const clipboardText = (e.clipboardData || window.clipboardData).getData("text").trim();
      const numericDigits = clipboardText.replace(/[^0-9]/g, "");
      
      if (numericDigits.length > 0) {
        let currentIdx = index;
        // If the paste is 6 digits, we start pasting from index 0
        if (numericDigits.length === 6) {
          currentIdx = 0;
        }

        for (let i = 0; i < numericDigits.length && currentIdx < otpInputs.length; i++) {
          otpInputs[currentIdx].value = numericDigits[i];
          otpInputs[currentIdx].classList.add("filled");
          currentIdx++;
        }

        // Focus next empty input, or the last input if all are full
        const focusIdx = Math.min(currentIdx, otpInputs.length - 1);
        otpInputs[focusIdx].focus();
      }
    });
  });

  // Focus the first input automatically on load
  if (otpInputs.length > 0) {
    otpInputs[0].focus();
  }

  // 7. Timer Countdown Logic (05:00)
  let timeLeft = 300; // 5 minutes
  let timerInterval = null;
  const timerText = document.getElementById("timer-countdown-text");
  const btnSubmitOtp = document.getElementById("btn-submit-otp");

  function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        timerText.textContent = "00:00";
        showAlert("Kode OTP telah kedaluwarsa. Silakan Kirim Ulang Kode.", "error");
        
        // Disable inputs and submit button when expired
        otpInputs.forEach(inp => {
          inp.disabled = true;
          inp.classList.remove("filled");
        });
        if (btnSubmitOtp) btnSubmitOtp.disabled = true;
      } else {
        const mins = Math.floor(timeLeft / 60);
        const secs = timeLeft % 60;
        const minsStr = String(mins).padStart(2, "0");
        const secsStr = String(secs).padStart(2, "0");
        timerText.textContent = `${minsStr}:${secsStr}`;
      }
    }, 1000);
  }

  // Start the timer on mount
  startTimer();

  // 8. Resend OTP Logic
  const btnResendOtp = document.getElementById("btn-resend-otp");

  if (btnResendOtp) {
    btnResendOtp.addEventListener("click", async () => {
      hideAlert();
      btnResendOtp.disabled = true;
      const originalText = btnResendOtp.textContent;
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

        // Handle devOtp if returned by backend (when email service is mock/disabled)
        if (data.devOtp) {
          sessionStorage.setItem("dev_otp", data.devOtp);
          console.log(`[DEV ONLY] OTP Baru: ${data.devOtp}`);
        } else {
          sessionStorage.removeItem("dev_otp");
        }

        showAlert("Kode OTP baru berhasil dikirim ke email Anda.", "success");

        // Reset inputs
        otpInputs.forEach(inp => {
          inp.value = "";
          inp.disabled = false;
          inp.classList.remove("filled");
        });
        
        // Re-enable submit button
        if (btnSubmitOtp) btnSubmitOtp.disabled = false;

        // Reset timer to 5 minutes
        timeLeft = 300;
        timerText.textContent = "05:00";
        startTimer();

        // Focus first digit
        if (otpInputs.length > 0) otpInputs[0].focus();

      } catch (err) {
        showAlert(err.message, "error");
      } finally {
        btnResendOtp.disabled = false;
        btnResendOtp.textContent = originalText;
      }
    });
  }

  // 9. Submit OTP Form Verification
  const formVerifyOtp = document.getElementById("form-verify-otp");

  if (formVerifyOtp) {
    formVerifyOtp.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      // Collect 6 digits
      const otpCode = Array.from(otpInputs).map(inp => inp.value.trim()).join("");

      if (otpCode.length !== 6) {
        showAlert("Silakan masukkan 6 digit kode OTP secara lengkap.", "error");
        return;
      }

      if (btnSubmitOtp) {
        btnSubmitOtp.disabled = true;
        btnSubmitOtp.textContent = "Memverifikasi...";
      }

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

        // Store resetToken inside sessionStorage for Step 3 (ganti-password)
        sessionStorage.setItem("verify_resetToken", data.resetToken);

        showAlert("Kode OTP berhasil diverifikasi! Mengarahkan ke halaman password baru...", "success");

        // Redirect to Step 3: ganti-password
        setTimeout(() => {
          window.location.href = "/auth/ganti-password/index.html";
        }, 1500);

      } catch (err) {
        showAlert(err.message, "error");
        if (btnSubmitOtp) {
          btnSubmitOtp.disabled = false;
          btnSubmitOtp.textContent = "Verifikasi Kode";
        }
      }
    });
  }

  // 10. Sidebar Logout Button
  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("user");
      window.location.href = "/";
    });
  }
});
