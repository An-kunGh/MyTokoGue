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

function getOrderApiUrl() {
  const pathSegments = window.location.pathname.split("/").filter(Boolean);
  const selesaiIndex = pathSegments.indexOf("selesai-pembayaran");
  if (selesaiIndex === -1 || pathSegments.length < selesaiIndex + 3) {
    return null;
  }
  const idUser = pathSegments[selesaiIndex + 1];
  const idPesanan = pathSegments[selesaiIndex + 2];
  return `/api/pesanan/${encodeURIComponent(idUser)}/${encodeURIComponent(idPesanan)}`;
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
    deliveryAddress.textContent = order.alamatPengiriman || "";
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
  if (orderDetailButton) {
    orderDetailButton.addEventListener("click", () => {
      alert(
        `Detail pesanan ${order.idPesanan} akan ditampilkan di halaman berikutnya.`,
      );
    });
  }

  if (continueShoppingButton) {
    continueShoppingButton.addEventListener("click", () => {
      window.location.href = "/";
    });
  }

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

  const totalBeforeDiscount =
    (Number(order.subtotal) || 0) + (Number(order.ongkir) || 0);
  if (totalBeforeDiscount < 300000) return;

  const couponContainer = document.createElement("section");
  couponContainer.className = "diskon-coupon-card";
  couponContainer.style.cssText = `
    background: linear-gradient(135deg, #0F766E 0%, #14B8A6 100%);
    border-radius: 12px;
    padding: 24px;
    margin: 24px 0;
    color: white;
    box-shadow: 0 4px 12px rgba(15, 118, 110, 0.2);
  `;
  couponContainer.innerHTML = `
    <div style="display: flex; align-items: flex-start; gap: 16px;">
      <div style="font-size: 40px;">🎁</div>
      <div style="flex: 1;">
        <h3 style="margin: 0 0 8px 0; font-size: 18px; font-weight: 700;">Selamat! Anda Mendapat Kupon Diskon</h3>
        <p style="margin: 0 0 12px 0; font-size: 13px; opacity: 0.95; line-height: 1.4;">Terima kasih telah berbelanja! Karena total pembelian Anda melebihi Rp 300.000, berikut kupon untuk pembelian berikutnya.</p>
        <div style="background-color: rgba(255, 255, 255, 0.15); border-radius: 8px; padding: 12px; border: 2px dashed rgba(255, 255, 255, 0.5); display: flex; align-items: center; justify-content: space-between; gap: 12px;">
          <div>
            <p style="margin: 0 0 4px 0; font-size: 11px; opacity: 0.9; text-transform: uppercase; letter-spacing: 0.5px;">Kode Kupon</p>
            <span style="font-size: 20px; font-weight: 700; letter-spacing: 2px;">HEMAT001</span>
          </div>
          <button onclick="copyCouponCode('HEMAT001')" style="background-color: white; color: #0F766E; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; font-size: 12px; cursor: pointer; transition: all 0.2s;">📋 Salin</button>
        </div>
        <p style="margin: 12px 0 0 0; font-size: 12px; opacity: 0.85; line-height: 1.4;">✓ Diskon 10% untuk satu kali checkout berikutnya<br>✓ Berlaku untuk pembelian berikutnya</p>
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
    // Normalize server response into expected shape
    order = apiData;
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
      order.totalBayar =
        apiData.totalHarga ||
        order.subtotal + order.ongkir - (apiData.diskon || 0);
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
  // Display coupon if order subtotal + ongkir >= 300k
  displayCouponForOrder(order);
});
