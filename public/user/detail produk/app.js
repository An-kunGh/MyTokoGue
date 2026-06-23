const productLabel = document.getElementById("productLabel");
const productTitle = document.getElementById("productTitle");
const productSubtitle = document.getElementById("productSubtitle");
const productPrice = document.getElementById("productPrice");
const stockStatus = document.getElementById("stockStatus");
const quantityMinus = document.getElementById("quantityMinus");
const quantityPlus = document.getElementById("quantityPlus");
const quantityValue = document.getElementById("quantityValue");
const stockRemaining = document.getElementById("stockRemaining");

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
    (segment) => segment === "detail-produk" || segment === "detail produk"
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
  productLabel.textContent = `${categoryName.toUpperCase()} · HEADPHONE`;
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
    <a href="/" style="color: #0f766e; text-decoration: underline;">Kembali ke beranda</a>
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
    quantityValue.textContent = currentValue + 1;
  });
}

window.addEventListener("DOMContentLoaded", () => {
  attachQuantityHandlers();
  loadProductDetail();
});
