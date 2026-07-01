// public/user/selesai-pembayaran/app.js

const defaultOrder = {
  idPesanan: "ORD-20250620-0091",
  statusPembayaran: "Belum Bayar",
  totalBayar: 638000,
  subtotal: 927000,
  ongkir: 0,
  diskon: 289000,
  metodePembayaran: "QRIS All Payment",
  waktuLunas: "20 Jun 2025 14:18",
  batasWaktu: "22–24 Juni 2025",
  alamatPengiriman: "JNE REG · Jl. Keputih Tegal No. 5, Surabaya",
  emailCustomer: "ahmad.zaki@email.com",
  items: [
    {
      icon: "🎧",
      nama: "Headphone Bluetooth Pro Max",
      jumlah: 1,
      harga: 299000,
    },
    { icon: "👟", nama: "Sepatu Lari Sport", jumlah: 1, harga: 450000 },
    { icon: "💄", nama: "Lipstik Matte Premium", jumlah: 2, harga: 178000 },
  ],
};

const orderNumberValue = document.getElementById("orderNumberValue");
const totalPaidValue = document.getElementById("totalPaidValue");
const paymentMethod = document.getElementById("paymentMethod");
const paymentStatus = document.getElementById("paymentStatus");
const deliveryEta = document.getElementById("deliveryEta");
const deliveryAddress = document.getElementById("deliveryAddress");
const notificationText = document.getElementById("notificationText");
const notificationEmail = document.getElementById("notificationEmail");
const orderItemsList = document.getElementById("orderItemsList");
const orderDetailButton = document.getElementById("orderDetailButton");
const continueShoppingButton = document.getElementById(
  "continueShoppingButton",
);
const orderIdCopyButton = document.getElementById("orderIdCopyButton");

function formatRupiah(number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(number);
}

function formatAddress(alamatPengiriman) {
  if (!alamatPengiriman) return "";

  try {
    // Try to parse if it's a JSON string
    const address =
      typeof alamatPengiriman === "string"
        ? JSON.parse(alamatPengiriman)
        : alamatPengiriman;

    // Format: Jl. XX, Kec. XX, Kota, Provinsi, Kode Pos
    const parts = [
      address.fullAddress,
      address.district ? `Kec. ${address.district}` : "",
      address.city,
      address.province,
      address.postalCode,
    ].filter(Boolean);

    return parts.join(", ");
  } catch (e) {
    // If not JSON, return as-is
    return alamatPengiriman;
  }
}

function getOrderApiUrl() {
  const pathSegments = window.location.pathname.split("/").filter(Boolean);
  const selesaiIndex = pathSegments.indexOf("selesai-pembayaran");
  if (selesaiIndex !== -1 && pathSegments.length >= selesaiIndex + 3) {
    const idUser = pathSegments[selesaiIndex + 1];
    const idPesanan = pathSegments[selesaiIndex + 2];
    return `/api/pesanan/${encodeURIComponent(idUser)}/${encodeURIComponent(idPesanan)}`;
  }

  // Fallback to URL search parameters (?idUser=...&idPesanan=...)
  const urlParams = new URLSearchParams(window.location.search);
  const idUserParam = urlParams.get("idUser");
  const idPesananParam = urlParams.get("idPesanan");
  if (idUserParam && idPesananParam) {
    return `/api/pesanan/${encodeURIComponent(idUserParam)}/${encodeURIComponent(idPesananParam)}`;
  }

  return null;
}

async function fetchOrderData() {
  const apiUrl = getOrderApiUrl();
  if (!apiUrl) {
    return null;
  }

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error("Gagal memuat data pesanan:", error);
    return null;
  }
}

function renderOrderItems(items) {
  if (!orderItemsList) return;
  orderItemsList.innerHTML = "";
  items.forEach((item) => {
    const itemRow = document.createElement("div");
    itemRow.className = "item-row";
    itemRow.innerHTML = `
      <div class="item-icon">${item.icon || "🛒"}</div>
      <div class="item-info">
        <p>${item.nama || "Produk"}</p>
        <span>${item.jumlah}x</span>
      </div>
      <strong>${formatRupiah(item.harga)}</strong>
    `;
    orderItemsList.appendChild(itemRow);
  });
}

function updatePage(order) {
  if (orderNumberValue) {
    orderNumberValue.textContent = `#${order.idPesanan}`;
  }
  if (totalPaidValue) {
    totalPaidValue.textContent = formatRupiah(order.totalBayar || 0);
  }
  if (paymentMethod) {
    paymentMethod.textContent = `🏦 ${order.metodePembayaran || "QRIS All Payment"}`;
  }
  if (paymentStatus) {
    paymentStatus.textContent = `✓ ${order.statusPembayaran || "Belum Bayar"}, ${order.waktuLunas || ""}`;
  }
  if (deliveryEta) {
    deliveryEta.textContent = order.batasWaktu || "22–24 Juni 2025";
  }
  if (deliveryAddress) {
    deliveryAddress.textContent = formatAddress(order.alamatPengiriman) || "";
  }
  if (notificationText) {
    notificationText.textContent = "Detail pesanan dikirim ke";
  }
  if (notificationEmail) {
    notificationEmail.textContent = order.emailCustomer || "";
  }

  renderOrderItems(order.items || []);
}

function setupActions(order) {
  if (orderIdCopyButton) {
    orderIdCopyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(order.idPesanan);
        alert("Nomor pesanan berhasil disalin ke clipboard.");
      } catch (error) {
        console.warn("Gagal menyalin nomor pesanan:", error);
        alert("Salin nomor pesanan tidak didukung pada browser ini.");
      }
    });
  }
}

function showFallback(order) {
  updatePage(order);
  setupActions(order);
}

function displayCouponForOrder(order) {
  if (!order) return;

  // Hanya tampilkan jika ada voucherReward dari server
  const voucher = order.voucherReward;
  if (!voucher) return;

  const nilaiLabel =
    voucher.tipeDiskon === "PERSEN"
      ? `${voucher.nilaiDiskon}%`
      : formatRupiah(voucher.nilaiDiskon);

  const expiredDate = voucher.tanggalAkhir
    ? new Date(voucher.tanggalAkhir).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const couponContainer = document.createElement("section");
  couponContainer.className = "diskon-coupon-card";
  couponContainer.innerHTML = `
    <div class="coupon-content">
      <div class="coupon-emoji">🎁</div>
      <div class="coupon-details">
        <h3 class="coupon-title">Selamat! Anda Mendapat Kupon Diskon</h3>
        <p class="coupon-desc">Terima kasih telah berbelanja! Karena total pembelian Anda melebihi Rp 300.000, berikut kupon untuk pembelian berikutnya.</p>
        <div class="coupon-box">
          <div class="coupon-info-left">
            <p class="coupon-box-label">Kode Kupon</p>
            <span class="coupon-code">${voucher.kodeVoucher}</span>
          </div>
          <button class="coupon-copy-btn" onclick="copyCouponCode('${voucher.kodeVoucher}')">📋 Salin</button>
        </div>
        <p class="coupon-footer-notes">✓ Diskon ${nilaiLabel} untuk satu kali checkout berikutnya${expiredDate ? `<br>✓ Berlaku hingga ${expiredDate}` : ""}</p>
      </div>
    </div>
  `;

  const successCard = document.querySelector(".success-card");
  if (successCard && successCard.nextElementSibling) {
    successCard.nextElementSibling.parentNode.insertBefore(
      couponContainer,
      successCard.nextElementSibling,
    );
  } else if (successCard) {
    successCard.parentNode.insertBefore(
      couponContainer,
      successCard.nextElementSibling,
    );
  }
}

window.copyCouponCode = async function (code) {
  try {
    await navigator.clipboard.writeText(code);
    const btn = event.target;
    const originalText = btn.textContent;
    btn.textContent = "✓ Tersalin";
    setTimeout(() => {
      btn.textContent = originalText;
    }, 2000);
  } catch (error) {
    alert("Gagal menyalin kode kupon.");
  }
};

window.addEventListener("DOMContentLoaded", async () => {
  let order = null;

  const apiData = await fetchOrderData();
  if (apiData) {
    order = apiData;
    // Normalisasi data dari server
    if (apiData.detailPesanan && Array.isArray(apiData.detailPesanan)) {
      order.subtotal = apiData.detailPesanan.reduce(
        (s, d) => s + (Number(d.hargaPerProduk) || 0) * (d.jumlah || 0),
        0,
      );
      order.items = apiData.detailPesanan.map((d) => ({
        icon: "🛒",
        nama: d.produk?.namaProduk || d.nama || "Produk",
        jumlah: d.jumlah,
        harga: Number(d.hargaPerProduk),
      }));
      order.ongkir = apiData.ongkir || 0;
      order.totalBayar = apiData.totalHarga ||
        order.subtotal + order.ongkir;
      order.waktuLunas = apiData.tanggalPesanan
        ? new Date(apiData.tanggalPesanan).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
        : order.waktuLunas;
    }
    // voucherReward sudah ada di apiData langsung (dari server)
  } else {
    const localStored = JSON.parse(
      localStorage.getItem("selesaiPembayaranOrder") || "null",
    );
    if (localStored) {
      order = localStored;
    } else {
      order = defaultOrder;
    }
  }

  showFallback(order);
  // Tampilkan kupon reward jika ada (data langsung dari voucherReward API)
  displayCouponForOrder(order);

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
