// public/user/pembayaran/app.js

const defaultOrder = {
  idUser: "USER001",
  idPesanan: "ORD-20250620-0091",
  statusPembayaran: "Menunggu Bayar",
  totalBayar: 638000,
  subtotal: 927000,
  ongkir: 0,
  diskon: 289000,
  batasWaktu: "21 Jun 2025, 14:32 WIB",
  items: [
    { icon: "🎧", nama: "Headphone BT Pro Max", jumlah: 1, harga: 299000 },
    { icon: "👟", nama: "Sepatu Lari Sport", jumlah: 1, harga: 450000 },
    { icon: "💄", nama: "Lipstik Matte Premium", jumlah: 2, harga: 178000 }
  ]
};

function formatRupiah(number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0
  }).format(number);
}

function renderOrderItems(items) {
  const orderItemsContainer = document.getElementById("orderItemsContainer");
  if (!orderItemsContainer) return;

  orderItemsContainer.innerHTML = "";
  items.forEach((item) => {
    const itemEl = document.createElement("div");
    itemEl.className = "order-item";
    itemEl.innerHTML = `
      <div class="item-icon">${item.icon}</div>
      <div>
        <p>${item.nama}</p>
        <span>${item.jumlah}x · ${formatRupiah(item.harga)}</span>
      </div>
    `;
    orderItemsContainer.appendChild(itemEl);
  });
}

function setPaymentStatus(status) {
  const paymentStatusText = document.getElementById("paymentStatusText");
  const paymentStatusBadge = document.getElementById("paymentStatusBadge");
  const statusLabel = status || "Menunggu Bayar";

  if (paymentStatusText) {
    paymentStatusText.textContent = statusLabel === "Lunas"
      ? "Pembayaran sudah berhasil dikonfirmasi."
      : "🔄 Memeriksa status pembayaran secara otomatis...";
  }

  if (paymentStatusBadge) {
    paymentStatusBadge.textContent = statusLabel === "Lunas"
      ? "✓ Pembayaran Selesai"
      : `⏳ ${statusLabel}`;
  }
}

function updateOrderSummary(order) {
  const orderNumberValue = document.getElementById("orderNumberValue");
  const orderNumberSubtitle = document.getElementById("orderNumberSubtitle");
  const subtotalValue = document.getElementById("subtotalValue");
  const shippingValue = document.getElementById("shippingValue");
  const discountValue = document.getElementById("discountValue");
  const totalValue = document.getElementById("totalValue");
  const totalAmount = document.getElementById("totalAmount");
  const deadlineValue = document.querySelector(".deadline strong");

  if (orderNumberValue) orderNumberValue.textContent = `#${order.idPesanan}`;
  if (orderNumberSubtitle) orderNumberSubtitle.textContent = `#${order.idPesanan}`;
  if (subtotalValue) subtotalValue.textContent = formatRupiah(order.subtotal);
  if (shippingValue) shippingValue.textContent = order.ongkir === 0 ? "GRATIS" : formatRupiah(order.ongkir);
  if (discountValue) discountValue.textContent = `−${formatRupiah(order.diskon)}`;
  if (totalValue) totalValue.textContent = formatRupiah(order.totalBayar);
  if (totalAmount) totalAmount.textContent = formatRupiah(order.totalBayar);
  if (deadlineValue) deadlineValue.textContent = order.batasWaktu;

  renderOrderItems(order.items);
  setPaymentStatus(order.statusPembayaran);
}

function saveOrderToStorage(order) {
  localStorage.setItem("pembayaranOrder", JSON.stringify(order));
}

function loadOrderFromStorage() {
  const storedOrder = localStorage.getItem("pembayaranOrder");
  if (!storedOrder) return null;

  try {
    const parsed = JSON.parse(storedOrder);
    return parsed && parsed.idPesanan ? parsed : null;
  } catch (error) {
    console.warn("Gagal membaca data pembayaran dari localStorage:", error);
    return null;
  }
}

function generateQRCode(text) {
  const canvas = document.getElementById("qrcodeCanvas");
  if (!canvas) return;

  const encodedText = encodeURIComponent(text);
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodedText}`;

  const img = new Image();
  img.onload = function () {
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
  };
  img.onerror = function () {
    console.warn("Gagal memuat QR code dari API");
    generateQRCodeFallback(text, canvas);
  };
  img.src = qrImageUrl;
}

function generateQRCodeFallback(text, canvas) {
  const ctx = canvas.getContext("2d");
  const size = canvas.width;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "#0f172a";
  ctx.font = "14px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  
  const lines = text.match(/.{1,16}/g) || [];
  const lineHeight = 20;
  const startY = (size - (lines.length * lineHeight)) / 2;

  lines.forEach((line, index) => {
    ctx.fillText(line, size / 2, startY + index * lineHeight);
  });
}

function downloadInvoice(order) {
  const lines = [
    "MyTokoGue - Bukti Pembayaran",
    "==============================",
    `No. Pesanan: ${order.idPesanan}`,
    `Total Bayar: ${formatRupiah(order.totalBayar)}`,
    `Subtotal: ${formatRupiah(order.subtotal)}`,
    `Ongkos Kirim: ${order.ongkir === 0 ? "GRATIS" : formatRupiah(order.ongkir)}`,
    `Diskon: −${formatRupiah(order.diskon)}`,
    `Status Pembayaran: ${order.statusPembayaran}`,
    `Batas Waktu: ${order.batasWaktu}`,
    "\nDaftar Produk:",
    ...order.items.map(item => `- ${item.nama} (${item.jumlah}x) ${formatRupiah(item.harga)}`),
    "\nTerima kasih telah berbelanja di MyTokoGue!"
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${order.idPesanan}-invoice.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
function initializePage() {
  let orderData = loadOrderFromStorage() || defaultOrder;
  saveOrderToStorage(orderData);
  updateOrderSummary(orderData);

  // Set user badge initials dynamically from active session
  const savedUser = localStorage.getItem("user");
  if (savedUser) {
    try {
      const userObj = JSON.parse(savedUser);
      if (userObj && userObj.namaUser) {
        const names = userObj.namaUser.trim().split(" ");
        let initials = "";
        if (names.length > 0) initials += names[0].charAt(0).toUpperCase();
        if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
        const userBadge = document.querySelector(".user-badge");
        if (userBadge) {
          userBadge.textContent = initials || "MT";
          userBadge.title = userObj.namaUser;
        }
      }
    } catch (e) {
      console.warn("Gagal membaca user dari localStorage untuk user-badge:", e);
    }
  }

  const qrText = `QRIS|ORDER:${orderData.idPesanan}|AMOUNT:${orderData.totalBayar}`;
  generateQRCode(qrText);

  // Upload proof of payment
  const uploadInput = document.getElementById("uploadProofInput");
  const uploadButton = document.getElementById("uploadProofButton");

  if (uploadButton && uploadInput) {
    uploadButton.addEventListener("click", () => {
      const file = uploadInput.files && uploadInput.files[0];
      if (!file) {
        alert("Pilih file gambar (.jpg atau .png) terlebih dahulu.");
        return;
      }

      const validTypes = ["image/jpeg", "image/png"];
      if (!validTypes.includes(file.type)) {
        alert("Format tidak didukung. Gunakan file .jpg atau .png.");
        return;
      }

      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        alert("Ukuran file terlalu besar. Maksimal 10MB.");
        return;
      }

      const reader = new FileReader();
      uploadButton.disabled = true;
      uploadButton.textContent = "Mengunggah...";
      reader.onload = function (e) {
        const dataUrl = e.target.result;
        // Simpan bukti pembayaran ke localStorage (untuk halaman selesai)
        const finishedOrder = { ...orderData, statusPembayaran: "Lunas", proofOfPayment: dataUrl };
        localStorage.setItem("selesaiPembayaranOrder", JSON.stringify(finishedOrder));

        const orderId = orderData.idPesanan;
        const userId = orderData.idUser || "USER001";
        // Redirect to selesai-pembayaran page
        window.location.href = `/selesai-pembayaran/${encodeURIComponent(userId)}/${encodeURIComponent(orderId)}`;
      };
      reader.onerror = function () {
        alert("Gagal membaca file. Silakan coba lagi.");
        uploadButton.disabled = false;
        uploadButton.textContent = "📤 Upload Bukti Pembayaran";
      };
      reader.readAsDataURL(file);
    });
  }

  const cancelButton = document.getElementById("cancelButton");
  if (cancelButton) {
    cancelButton.addEventListener("click", () => {
      const confirmation = confirm("Yakin ingin membatalkan pesanan ini?");
      if (confirmation) {
        localStorage.removeItem("pembayaranOrder");
        alert("Pesanan dibatalkan. Silakan kembali ke halaman utama.");
        window.location.href = "../dashboard/index.html";
      }
    });
  }
}

window.addEventListener("DOMContentLoaded", initializePage);
