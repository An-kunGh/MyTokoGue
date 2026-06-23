// public/user/selesai-pembayaran/app.js

const defaultOrder = {
  idPesanan: "ORD-20250620-0091",
  statusPembayaran: "Lunas",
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
    { icon: "🎧", nama: "Headphone Bluetooth Pro Max", jumlah: 1, harga: 299000 },
    { icon: "👟", nama: "Sepatu Lari Sport", jumlah: 1, harga: 450000 },
    { icon: "💄", nama: "Lipstik Matte Premium", jumlah: 2, harga: 178000 }
  ]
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
const continueShoppingButton = document.getElementById("continueShoppingButton");
const orderIdCopyButton = document.getElementById("orderIdCopyButton");

function formatRupiah(number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0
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
    paymentStatus.textContent = `✓ ${order.statusPembayaran || "Lunas"}, ${order.waktuLunas || ""}`;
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
      alert(`Detail pesanan ${order.idPesanan} akan ditampilkan di halaman berikutnya.`);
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

window.addEventListener("DOMContentLoaded", async () => {
  const apiData = await fetchOrderData();
  if (apiData) {
    showFallback(apiData);
    return;
  }

  const localStored = JSON.parse(localStorage.getItem("selesaiPembayaranOrder") || "null");
  if (localStored) {
    showFallback(localStored);
    return;
  }

  showFallback(defaultOrder);
});
