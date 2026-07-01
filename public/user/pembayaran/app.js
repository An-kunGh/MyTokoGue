// public/user/pembayaran/app.js

document.addEventListener("DOMContentLoaded", async () => {
  // 1. Verify User Session
  const savedUser = localStorage.getItem("user");
  if (!savedUser) {
    alert("Silakan masuk (login) terlebih dahulu!");
    window.location.href = "../../auth/login-register/index.html";
    return;
  }

  let user = {};
  try {
    user = JSON.parse(savedUser);
  } catch (e) {
    console.error("Error parsing user from localStorage:", e);
    window.location.href = "../../auth/login-register/index.html";
    return;
  }

  // Render initials in navbar
  function getInitials(name) {
    if (!name) return "MT";
    const names = name.trim().split(" ");
    let initials = "";
    if (names.length > 0) initials += names[0].charAt(0).toUpperCase();
    if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
    return initials || "MT";
  }

  const profileInitials = document.querySelector(".profile-initials");
  if (profileInitials) {
    profileInitials.textContent = getInitials(user.namaUser || user.username);
  }

  // 2. Load Order Details (from URL param ?idPesanan=... or localStorage fallback)
  const urlParams = new URLSearchParams(window.location.search);
  let paramIdPesanan = urlParams.get("idPesanan");
  
  // Try to find the order ID from localStorage if not present in the URL query params
  if (!paramIdPesanan) {
    const orderDataRaw = localStorage.getItem("selesaiPembayaranOrder");
    if (orderDataRaw) {
      try {
        const parsed = JSON.parse(orderDataRaw);
        if (parsed && parsed.idPesanan) {
          paramIdPesanan = parsed.idPesanan;
        }
      } catch (e) {
        console.error("Error parsing local order storage:", e);
      }
    }
  }

  let orderData = {};
  let deadlineTime = new Date(new Date().getTime() + 24 * 60 * 60 * 1000); // fallback 24h

  if (paramIdPesanan) {
    try {
      const response = await fetch(`/api/pesanan/${user.idUser}/${paramIdPesanan}`);
      if (!response.ok) {
        throw new Error("Gagal mengambil pesanan dari server.");
      }
      const order = await response.json();
      
      const subtotal = Number(order.subtotal || 0);
      const ongkir = Number(order.ongkir || 0);
      const totalBayar = Number(order.totalBayar || 0);
      const diskon = Number(order.diskon || 0);

      orderData = {
        idPesanan: order.idPesanan,
        statusPembayaran: order.statusPembayaran,
        totalBayar: totalBayar,
        subtotal: subtotal,
        ongkir: ongkir,
        diskon: diskon,
        metodePembayaran: "Transfer Bank",
        waktuLunas: order.waktuLunas || "",
        batasWaktu: order.batasWaktu || "22–24 Juni 2025",
        alamatPengiriman: order.alamatPengiriman || "Alamat tidak tersedia",
        emailCustomer: order.emailCustomer || "-",
        items: (order.items || []).map(item => ({
          nama: item.nama || "Produk",
          jumlah: item.jumlah || 0,
          harga: Number(item.harga || 0)
        }))
      };

      if (order.batasWaktuPembayaran) {
        deadlineTime = new Date(order.batasWaktuPembayaran);
      }

      // Sync local storage so selesai-pembayaran can fallback to this if needed
      localStorage.setItem("selesaiPembayaranOrder", JSON.stringify(orderData));
    } catch (err) {
      console.error("Error loading order by URL:", err);
      alert("Gagal memuat pesanan. Anda akan diarahkan ke Beranda.");
      window.location.href = "../dashboard/index.html";
      return;
    }
  } else {
    // True fallback if absolutely no order ID exists anywhere
    const orderDataRaw = localStorage.getItem("selesaiPembayaranOrder");
    if (!orderDataRaw) {
      alert("Data pesanan tidak ditemukan.");
      window.location.href = "../dashboard/index.html";
      return;
    }
    try {
      orderData = JSON.parse(orderDataRaw);
      const orderTime = orderData.waktuLunas ? new Date() : new Date(); // local simulation fallback
      deadlineTime = new Date(orderTime.getTime() + 24 * 60 * 60 * 1000);
    } catch (e) {
      console.error("Error parsing order details:", e);
      window.location.href = "../dashboard/index.html";
      return;
    }
  }

  // Check if order has expired
  const isExpired = orderData.statusPembayaran === "Kadaluarsa" || (deadlineTime <= new Date());
  if (isExpired) {
    alert("Pembayaran pesanan ini telah kadaluarsa.");
    window.location.href = "../pesanan/index.html";
    return;
  }

  // Check if order is already checking
  if (orderData.statusPembayaran === "Checking") {
    alert("Pembayaran pesanan ini sedang diverifikasi oleh admin.");
    window.location.href = "../pesanan/index.html";
    return;
  }

  // Check if order is already paid
  if (orderData.statusPembayaran === "Lunas") {
    alert("Pesanan ini sudah lunas.");
    window.location.href = `../selesai-pembayaran/index.html?idUser=${user.idUser}&idPesanan=${orderData.idPesanan}`;
    return;
  }

  // 3. Format Currency Helper
  function formatRupiah(number) {
    if (number === null || number === undefined) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(number);
  }

  // Populate Bill Details
  const orderNumberEl = document.getElementById("order-number");
  const totalAmountEl = document.getElementById("total-amount-display");
  const expiryDateEl = document.getElementById("expiry-date-display");

  if (orderNumberEl) orderNumberEl.textContent = `#${orderData.idPesanan}`;
  if (totalAmountEl) totalAmountEl.textContent = formatRupiah(orderData.totalBayar);
  
  if (expiryDateEl) {
    expiryDateEl.textContent = deadlineTime.toLocaleString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }) + " WIB";
  }

  // 4. Tab Switching BCA / Mandiri
  const tabButtons = document.querySelectorAll(".bank-tab-btn");
  const bcaDetails = document.getElementById("bca-details");
  const mandiriDetails = document.getElementById("mandiri-details");

  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      // Remove active from all tabs
      tabButtons.forEach(b => b.classList.remove("active"));
      // Add active to clicked tab
      btn.classList.add("active");

      const bank = btn.getAttribute("data-bank");
      if (bank === "bca") {
        bcaDetails.classList.add("active");
        mandiriDetails.classList.remove("active");
      } else {
        mandiriDetails.classList.add("active");
        bcaDetails.classList.remove("active");
      }
    });
  });

  // 5. Copy To Clipboard Logic
  const copyButtons = document.querySelectorAll(".btn-copy, .btn-copy-small");
  copyButtons.forEach(btn => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy-target");
      const targetEl = document.getElementById(targetId);
      
      let textToCopy = "";
      if (targetEl) {
        textToCopy = targetEl.textContent.replace("Rp", "").replace(/\./g, "").trim();
      } else {
        // Fallback or specific elements (like order id or total text)
        if (targetId === "total-amount-display") {
          textToCopy = orderData.totalBayar.toString();
        } else if (targetId === "order-number") {
          textToCopy = orderData.idPesanan;
        }
      }

      try {
        await navigator.clipboard.writeText(textToCopy);
        const originalText = btn.textContent;
        btn.textContent = "✓ Tersalin";
        btn.style.borderColor = "#10B981";
        btn.style.color = "#10B981";
        
        setTimeout(() => {
          btn.textContent = originalText;
          btn.style.borderColor = "";
          btn.style.color = "";
        }, 2000);
      } catch (err) {
        console.error("Gagal menyalin text:", err);
      }
    });
  });

  // 6. Accordion (Payment Instructions)
  const accordionHeaders = document.querySelectorAll(".accordion-header");
  accordionHeaders.forEach(header => {
    header.addEventListener("click", () => {
      const content = header.nextElementSibling;
      const arrow = header.querySelector(".accordion-arrow");
      
      // Toggle current
      const isActive = header.classList.contains("active");
      
      if (isActive) {
        header.classList.remove("active");
        content.classList.remove("active");
        if (arrow) arrow.textContent = "▼";
      } else {
        header.classList.add("active");
        content.classList.add("active");
        if (arrow) arrow.textContent = "▲";
      }
    });
  });

  // 7. Drag and Drop File Upload
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("file-input");
  const btnBrowse = document.getElementById("btn-browse");
  const uploadPrompt = document.getElementById("upload-prompt");
  const uploadPreview = document.getElementById("upload-preview");
  const previewImage = document.getElementById("preview-image");
  const fileNameEl = document.getElementById("file-name");
  const fileSizeEl = document.getElementById("file-size");
  const btnRemove = document.getElementById("btn-remove");
  const btnSubmit = document.getElementById("btn-submit-payment");

  let uploadedFile = null;

  // Open file dialog when clicking dropzone prompt
  btnBrowse.addEventListener("click", (e) => {
    e.stopPropagation(); // prevent triggering dropzone click
    fileInput.click();
  });

  dropzone.addEventListener("click", () => {
    if (!uploadedFile) {
      fileInput.click();
    }
  });

  // Drag-and-drop events
  ["dragenter", "dragover"].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    }, false);
  });

  ["dragleave", "drop"].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
    }, false);
  });

  dropzone.addEventListener("drop", (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  });

  fileInput.addEventListener("change", (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  });

  function handleFile(file) {
    // Validate file type
    if (!file.type.startsWith("image/")) {
      alert("Hanya file gambar yang didukung (JPG, JPEG, PNG).");
      return;
    }

    // Validate file size (5MB = 5 * 1024 * 1024 bytes)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      alert("Ukuran file maksimal adalah 5 MB.");
      return;
    }

    uploadedFile = file;

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
      previewImage.src = e.target.result;
      fileNameEl.textContent = file.name;
      fileSizeEl.textContent = (file.size / (1024 * 1024)).toFixed(2) + " MB";
      
      uploadPrompt.style.display = "none";
      uploadPreview.style.display = "flex";
      
      // Enable Submit Button
      btnSubmit.removeAttribute("disabled");
    };
    reader.readAsDataURL(file);
  }

  // Remove File Logic
  btnRemove.addEventListener("click", (e) => {
    e.stopPropagation(); // prevent opening file dialog
    clearUpload();
  });

  function clearUpload() {
    uploadedFile = null;
    fileInput.value = "";
    previewImage.src = "";
    fileNameEl.textContent = "";
    fileSizeEl.textContent = "";
    
    uploadPrompt.style.display = "flex";
    uploadPreview.style.display = "none";
    
    // Disable Submit Button
    btnSubmit.setAttribute("disabled", "true");
  }

  // 8. Countdown Timer Logic based on real deadlineTime
  const timerEl = document.getElementById("countdown-timer");
  let timeLeftSeconds = Math.max(0, Math.floor((deadlineTime.getTime() - new Date().getTime()) / 1000));

  const countdownInterval = setInterval(() => {
    if (timeLeftSeconds <= 0) {
      clearInterval(countdownInterval);
      if (timerEl) timerEl.textContent = "EXPIRED";
      btnSubmit.setAttribute("disabled", "true");
      alert("Waktu pembayaran telah habis. Pesanan Anda dibatalkan.");
      window.location.href = "../pesanan/index.html";
      return;
    }

    timeLeftSeconds--;

    const hours = Math.floor(timeLeftSeconds / 3600);
    const minutes = Math.floor((timeLeftSeconds % 3600) / 60);
    const seconds = timeLeftSeconds % 60;

    const formattedTime = 
      String(hours).padStart(2, "0") + ":" + 
      String(minutes).padStart(2, "0") + ":" + 
      String(seconds).padStart(2, "0");

    if (timerEl) timerEl.textContent = formattedTime;

    // Change pulse color if less than 1 hour
    if (timeLeftSeconds < 3600) {
      const pulseDot = document.querySelector(".countdown-pulse-dot");
      const countdownText = document.querySelector(".countdown-wrapper");
      if (pulseDot) pulseDot.style.backgroundColor = "#EF4444";
      if (countdownText) countdownText.style.color = "#EF4444";
    }
  }, 1000);

  // 9. Submit Proof of Payment
  btnSubmit.addEventListener("click", async () => {
    if (!uploadedFile) return;

    btnSubmit.setAttribute("disabled", "true");
    btnSubmit.textContent = "⏳ Mengirim Bukti...";

    const base64Data = previewImage.src;

    try {
      const response = await fetch(`/api/pesanan/${user.idUser}/${orderData.idPesanan}/upload-bukti`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          buktiPembayaran: base64Data
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Gagal mengunggah bukti pembayaran.");
      }

      // Update order status in localStorage to "Lunas"
      const currentTimeStr = new Date().toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      orderData.statusPembayaran = "Checking";
      orderData.waktuLunas = currentTimeStr;
      orderData.buktiPembayaran = result.buktiPembayaran;

      localStorage.setItem("selesaiPembayaranOrder", JSON.stringify(orderData));

      // Show success indicator, then redirect
      btnSubmit.style.backgroundColor = "#10B981";
      btnSubmit.textContent = "✓ Bukti Terkirim!";

      setTimeout(() => {
        alert("Bukti pembayaran berhasil dikirim. Silakan tunggu verifikasi admin.");
        window.location.href = "../pesanan/index.html";
      }, 1200);
    } catch (error) {
      console.error(error);
      alert(error.message || "Terjadi kesalahan saat mengunggah bukti pembayaran.");
      btnSubmit.removeAttribute("disabled");
      btnSubmit.textContent = "🔒 Saya Sudah Bayar & Kirim Bukti";
    }
  });

  // Update Cart Badge Count from Database API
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
