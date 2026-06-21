// public/user/profile/ganti-nomor/app.js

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

  // Helper to get initials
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

  // 2. Populate Header & Sidebar
  const profileInitials = document.querySelector(".profile-initials");
  if (profileInitials) profileInitials.textContent = initials;

  const sidebarAvatar = document.querySelector(".sidebar-user-card .avatar-circle");
  const sidebarName = document.querySelector(".sidebar-user-card .user-display-name");
  const sidebarEmail = document.querySelector(".sidebar-user-card .user-display-email");
  if (sidebarAvatar) sidebarAvatar.textContent = initials;
  if (sidebarName) sidebarName.textContent = user.namaUser || "User MyTokoGue";
  if (sidebarEmail) sidebarEmail.textContent = user.email || "-";

  // 3. State Variables
  let newPhoneNumber = "";
  let countdownInterval = null;
  const timerDuration = 5 * 60; // 5 minutes in seconds

  // DOM Selectors
  const stepNode1 = document.getElementById("step-node-1");
  const stepNode2 = document.getElementById("step-node-2");
  
  const panelStep1 = document.getElementById("panel-step1");
  const panelStep2 = document.getElementById("panel-step2");
  
  const wizardAlert = document.getElementById("wizard-alert");
  
  // Step 1 selectors
  const formStep1 = document.getElementById("form-step1");
  const inputNewPhone = document.getElementById("input-new-phone");
  const phonePreviewBox = document.getElementById("phone-preview-box");
  const previewPhoneValue = document.getElementById("preview-phone-value");
  const btnSubmitStep1 = document.getElementById("btn-submit-step1");

  // Step 2 selectors
  const formStep2 = document.getElementById("form-step2");
  const otpPhoneDisplay = document.getElementById("otp-phone-display");
  const otpInputs = document.querySelectorAll(".otp-digit-input");
  const countdownTimer = document.getElementById("countdown-timer");
  const btnResendOtp = document.getElementById("btn-resend-otp");
  const btnSubmitStep2 = document.getElementById("btn-submit-step2");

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

  // 4. STEP 1 - Enter Phone Number Input Event
  inputNewPhone.addEventListener("input", () => {
    const val = inputNewPhone.value.trim();
    if (val) {
      phonePreviewBox.style.display = "flex";
      // Format preview nicely with dashes (like mockup: 0823-1234-5678)
      previewPhoneValue.textContent = formatPhoneNumber(val);
    } else {
      phonePreviewBox.style.display = "none";
    }
  });

  // Helper function to format phone number
  function formatPhoneNumber(num) {
    const cleaned = num.replace(/\D/g, "");
    if (cleaned.length <= 4) return cleaned;
    if (cleaned.length <= 8) return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}`;
  }

  // Masking phone number for OTP display (e.g. 082312345678 -> 08•••••••••8)
  function maskPhoneNumber(num) {
    if (num.length <= 4) return num;
    const start = num.slice(0, 2);
    const end = num.slice(-1);
    const hiddenCount = num.length - 3;
    const bullets = "•".repeat(hiddenCount > 0 ? hiddenCount : 8);
    return `${start}${bullets}${end}`;
  }

  // 5. Submit Form Step 1 - Send OTP API Call
  if (formStep1) {
    formStep1.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      newPhoneNumber = inputNewPhone.value.trim();
      if (!newPhoneNumber) {
        showAlert("Nomor telepon tidak boleh kosong.", "error");
        return;
      }

      // Basic validation
      if (!/^\d{9,15}$/.test(newPhoneNumber)) {
        showAlert("Format nomor telepon tidak valid. Gunakan 9 hingga 15 digit angka.", "error");
        return;
      }

      btnSubmitStep1.disabled = true;
      btnSubmitStep1.textContent = "Mengirim...";

      try {
        const response = await fetch(`/api/users/${user.idUser}/change-phone/send-otp`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ newPhone: newPhoneNumber })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Gagal mengirim kode verifikasi.");
        }

        // OTP sent successfully! Transition to Step 2
        showAlert("Kode verifikasi OTP berhasil dikirim ke nomor baru Anda!", "success");
        setTimeout(hideAlert, 4000);

        // Update Stepper Visuals
        stepNode1.classList.remove("active");
        stepNode1.classList.add("completed");
        const step1Number = stepNode1.querySelector(".step-number");
        if (step1Number) step1Number.textContent = "✓";

        stepNode2.classList.add("active");

        // Swap Panel view
        panelStep1.style.display = "none";
        panelStep2.style.display = "flex";

        // Display masked phone number
        otpPhoneDisplay.textContent = maskPhoneNumber(newPhoneNumber);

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

  // 6. Countdown Timer Logic
  function startCountdown() {
    if (countdownInterval) clearInterval(countdownInterval);
    
    // Disable resend button initially
    btnResendOtp.disabled = true;
    
    let timeRemaining = timerDuration;
    
    // Enable all inputs
    otpInputs.forEach(input => {
      input.disabled = false;
      input.classList.remove("disabled-style");
    });
    btnSubmitStep2.disabled = false;

    updateTimerDisplay(timeRemaining);

    countdownInterval = setInterval(() => {
      timeRemaining--;
      updateTimerDisplay(timeRemaining);

      if (timeRemaining <= 0) {
        clearInterval(countdownInterval);
        
        // Timeout state
        countdownTimer.textContent = "Kedaluwarsa";
        btnResendOtp.disabled = false;
        btnSubmitStep2.disabled = true;
        
        // Disable OTP input boxes
        otpInputs.forEach(input => {
          input.disabled = true;
        });

        showAlert("Kode OTP telah kedaluwarsa. Silakan kirim ulang kode baru.", "error");
      }
    }, 1000);
  }

  function updateTimerDisplay(seconds) {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    countdownTimer.textContent = `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  // 7. Resend OTP Button Handler
  if (btnResendOtp) {
    btnResendOtp.addEventListener("click", async () => {
      hideAlert();
      btnResendOtp.disabled = true;
      btnResendOtp.textContent = "Mengirim...";

      try {
        const response = await fetch(`/api/users/${user.idUser}/change-phone/send-otp`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ newPhone: newPhoneNumber })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Gagal mengirim ulang kode verifikasi.");
        }

        showAlert("Kode OTP baru berhasil dikirim!", "success");
        setTimeout(hideAlert, 4000);

        // Reset inputs and focus
        otpInputs.forEach(inp => inp.value = "");
        if (otpInputs[0]) otpInputs[0].focus();

        // Restart timer
        startCountdown();

      } catch (err) {
        showAlert(err.message, "error");
        btnResendOtp.disabled = false;
      } finally {
        btnResendOtp.textContent = "Kirim Ulang Kode";
      }
    });
  }

  // 8. OTP Grid Keyboard Navigation
  otpInputs.forEach((input, index) => {
    // Force focus to enter digits
    input.addEventListener("input", (e) => {
      // Allow only numbers
      input.value = input.value.replace(/\D/g, "");
      
      if (input.value && index < otpInputs.length - 1) {
        // Move focus to next input
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace") {
        if (!input.value && index > 0) {
          // Empty field, move back to previous input and clear it
          otpInputs[index - 1].value = "";
          otpInputs[index - 1].focus();
        } else {
          // Clear current field
          input.value = "";
        }
        e.preventDefault();
      }
    });
  });

  // 9. Submit OTP Form Step 2 - Verify OTP & Save Phone API Call
  if (formStep2) {
    formStep2.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideAlert();

      // Collect all digits
      let otpCode = "";
      otpInputs.forEach(input => {
        otpCode += input.value.trim();
      });

      if (otpCode.length < 6) {
        showAlert("Kode OTP harus terdiri dari 6 digit angka.", "error");
        return;
      }

      btnSubmitStep2.disabled = true;
      btnSubmitStep2.textContent = "Verifikasi...";

      try {
        const response = await fetch(`/api/users/${user.idUser}/change-phone/verify-otp`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ otp: otpCode, newPhone: newPhoneNumber })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Gagal memverifikasi kode OTP.");
        }

        // Successfully updated phone number!
        showAlert("Nomor telepon berhasil diperbarui!", "success");
        clearInterval(countdownInterval);

        // Update local session storage
        localStorage.setItem("user", JSON.stringify(data.user));

        // Redirect back to profile page
        setTimeout(() => {
          window.location.href = "/user/profile/index.html";
        }, 1500);

      } catch (err) {
        showAlert(err.message, "error");
        btnSubmitStep2.disabled = false;
        btnSubmitStep2.textContent = "Verifikasi Kode";
      }
    });
  }
});
