const productLabel = document.getElementById("productLabel");
const productTitle = document.getElementById("productTitle");
const productSubtitle = document.getElementById("productSubtitle");
const productPrice = document.getElementById("productPrice");
const stockStatus = document.getElementById("stockStatus");
const quantityMinus = document.getElementById("quantityMinus");
const quantityPlus = document.getElementById("quantityPlus");
const quantityValue = document.getElementById("quantityValue");
const stockRemaining = document.getElementById("stockRemaining");

let currentProduct = null;
let user = null;

// Parse User from localStorage
const savedUser = localStorage.getItem("user");
if (savedUser) {
  try {
    user = JSON.parse(savedUser);
  } catch (e) {
    console.error("Error parsing user from localStorage:", e);
  }
}

function formatRupiah(number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(number);
}

function getDetailProductApiUrl() {
  const pathSegments = window.location.pathname.split("/").filter(Boolean);
  const detailIndex = pathSegments.findIndex(
    (segment) => segment === "detail-produk" || segment === "detail-produk"
  );

  if (detailIndex === -1 || pathSegments.length < detailIndex + 3) {
    return null;
  }

  const idKategori = pathSegments[detailIndex + 1];
  const kodeProduk = pathSegments[detailIndex + 2];
  return `/api/detail-produk/${encodeURIComponent(idKategori)}/${encodeURIComponent(kodeProduk)}`;
}

function updateProductView(product) {
  if (!product) return;

  const categoryName = product.kategori?.namaKategori || "Produk";
  productLabel.textContent = `${categoryName.toUpperCase()} · ${product.kodeProduk}`;
  productTitle.textContent = product.namaProduk || "Produk Tidak Diketahui";
  productSubtitle.textContent = product.kondisi
    ? `— ${product.kondisi.charAt(0).toUpperCase() + product.kondisi.slice(1)}`
    : "— Detail Produk";
  productPrice.textContent = product.harga !== null ? formatRupiah(Number(product.harga)) : "-";

  const stock = Number(product.stok || 0);
  const stockText = stock > 0 ? "Tersedia" : "Habis";
  stockStatus.textContent = `(${stockText})`;
  stockRemaining.textContent = `${stock} tersisa`;

  if (stock <= 0) {
    quantityMinus.disabled = true;
    quantityPlus.disabled = true;
  }
}

function showErrorMessage(message) {
  const detailPage = document.querySelector(".page-shell");
  if (!detailPage) return;
  detailPage.innerHTML = `<div style="padding: 40px; max-width: 720px; margin: 0 auto; text-align: center; color: #374151;">
    <h1>Produk tidak ditemukan</h1>
    <p>${message}</p>
    <a href="/user/dashboard/index.html" style="color: #0f766e; text-decoration: underline;">Kembali ke beranda</a>
  </div>`;
}

async function loadProductDetail() {
  const apiUrl = getDetailProductApiUrl();
  if (!apiUrl) {
    showErrorMessage("URL halaman produk tidak valid.");
    return;
  }

  try {
    const response = await fetch(apiUrl);
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const errorMessage = body.error || "Gagal memuat data produk.";
      showErrorMessage(errorMessage);
      return;
    }

    const product = await response.json();
    currentProduct = product;
    updateProductView(product);
  } catch (error) {
    showErrorMessage("Terjadi kesalahan koneksi. Silakan muat ulang halaman.");
    console.error("Load product detail failed:", error);
  }
}

function attachQuantityHandlers() {
  if (!quantityMinus || !quantityPlus || !quantityValue) return;

  quantityMinus.addEventListener("click", () => {
    const currentValue = Number(quantityValue.textContent) || 1;
    if (currentValue > 1) {
      quantityValue.textContent = currentValue - 1;
    }
  });

  quantityPlus.addEventListener("click", () => {
    const currentValue = Number(quantityValue.textContent) || 1;
    if (currentProduct && currentValue >= currentProduct.stok) {
      showToast(`Stok terbatas! Hanya tersedia ${currentProduct.stok} unit.`);
      return;
    }
    quantityValue.textContent = currentValue + 1;
  });
}

// Update Cart Badge Count from localStorage
function initCartBadge() {
  const cartBtn = document.querySelector(".cart-btn");
  if (!cartBtn) return;
  
  if (!user) return;
  
  const cartKey = "cart_" + user.idUser;
  let cartItems = [];
  try {
    cartItems = JSON.parse(localStorage.getItem(cartKey) || "[]");
  } catch (e) {}
  
  const totalQty = cartItems.reduce((sum, item) => sum + item.jumlah, 0);
  localStorage.setItem("cartCount", totalQty);
  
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
  headerBadge.textContent = totalQty;
}

// Toast Helper
function showToast(message, type = "error") {
  const toast = document.createElement("div");
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    background-color: #0F2D2B;
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    border-left: 4px solid ${type === "success" ? "#10B981" : "#0F766E"};
    z-index: 1000;
    transform: translateY(100px);
    opacity: 0;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  `;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.transform = "translateY(0)";
    toast.style.opacity = "1";
  }, 10);

  setTimeout(() => {
    toast.style.transform = "translateY(100px)";
    toast.style.opacity = "0";
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3000);
}

// Setup User Profile Avatar and Redirection
function setupUserProfile() {
  const userAvatar = document.querySelector(".user-avatar");
  if (user && user.namaUser && userAvatar) {
    const names = user.namaUser.trim().split(" ");
    let initials = "";
    if (names.length > 0) initials += names[0].charAt(0).toUpperCase();
    if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
    userAvatar.textContent = initials || "MT";
    userAvatar.title = user.namaUser;
  }
  if (userAvatar) {
    userAvatar.style.cursor = "pointer";
    userAvatar.addEventListener("click", () => {
      window.location.href = "/user/profile/index.html";
    });
  }
}

// Setup Add to Cart Click Action
function setupAddToCart() {
  const addToCartBtn = document.querySelector(".btn-outline");
  if (addToCartBtn) {
    addToCartBtn.addEventListener("click", () => {
      if (!user) {
        showToast("Silakan masuk (login) terlebih dahulu untuk menambahkan produk ke keranjang!");
        return;
      }
      if (!currentProduct) {
        showToast("Data produk belum termuat.");
        return;
      }

      const qty = Number(quantityValue.textContent) || 1;
      const cartKey = "cart_" + user.idUser;
      let cartItems = [];
      try {
        cartItems = JSON.parse(localStorage.getItem(cartKey) || "[]");
      } catch (e) {
        cartItems = [];
      }

      const existingItemIndex = cartItems.findIndex(
        item => item.idKategori === currentProduct.idKategori && item.kodeProduk === currentProduct.kodeProduk
      );

      const currentQty = existingItemIndex !== -1 ? cartItems[existingItemIndex].jumlah : 0;
      const newQty = currentQty + qty;

      if (Number(currentProduct.stok || 0) < newQty) {
        showToast(`Stok terbatas! Hanya tersedia ${currentProduct.stok} unit.`);
        return;
      }

      if (existingItemIndex !== -1) {
        cartItems[existingItemIndex].jumlah = newQty;
      } else {
        cartItems.push({
          idKategori: currentProduct.idKategori,
          kodeProduk: currentProduct.kodeProduk,
          namaProduk: currentProduct.namaProduk,
          harga: Number(currentProduct.harga),
          stok: Number(currentProduct.stok),
          kondisi: currentProduct.kondisi,
          jumlah: qty
        });
      }

      localStorage.setItem(cartKey, JSON.stringify(cartItems));
      initCartBadge();
      showToast(`Berhasil menambahkan ${qty} "${currentProduct.namaProduk}" ke keranjang!`, "success");
    });
  }
}

// Setup Buy Now Click Action (Direct Checkout)
function setupBuyNow() {
  const buyNowBtn = document.querySelector(".btn-primary");
  if (buyNowBtn) {
    buyNowBtn.addEventListener("click", () => {
      if (!user) {
        showToast("Silakan masuk (login) terlebih dahulu untuk membuat pesanan!");
        return;
      }
      if (!currentProduct) {
        showToast("Data produk belum termuat.");
        return;
      }

      const qty = Number(quantityValue.textContent) || 1;
      if (Number(currentProduct.stok || 0) < qty) {
        showToast(`Stok terbatas! Hanya tersedia ${currentProduct.stok} unit.`);
        return;
      }

      const checkoutItem = {
        idKategori: currentProduct.idKategori,
        kodeProduk: currentProduct.kodeProduk,
        namaProduk: currentProduct.namaProduk,
        harga: Number(currentProduct.harga),
        stok: Number(currentProduct.stok),
        kondisi: currentProduct.kondisi,
        jumlah: qty,
        checked: true
      };

      // Save as the checkout target in localStorage
      localStorage.setItem("checkoutItems", JSON.stringify([checkoutItem]));

      // Redirect directly to checkout page
      window.location.href = "/user/checkout/index.html";
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  attachQuantityHandlers();
  loadProductDetail();
  initCartBadge();
  setupUserProfile();
  setupAddToCart();
  setupBuyNow();
});
