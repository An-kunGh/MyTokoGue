// public/user/app.js

document.addEventListener("DOMContentLoaded", () => {
  let products = [];
  let categories = [];
  let activeCategoryId = "all"; // "all" means all categories
  let cartCount = parseInt(localStorage.getItem("cartCount") || "0", 10);

  // DOM Elements
  const categoryListContainer = document.querySelector(".category-list");
  const productsGrid = document.querySelector(".products-grid");
  const categoriesGrid = document.querySelector(".categories-grid");
  const profileBadge = document.querySelector(".profile-badge");
  const profileInitials = document.querySelector(".profile-initials");
  const cartBtn = document.querySelector(".cart-btn");

  // Create Cart Badge Count
  cartBtn.style.position = "relative";
  const cartBadge = document.createElement("span");
  cartBadge.className = "cart-badge-count";
  cartBadge.style.cssText = `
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
  cartBadge.textContent = cartCount;
  cartBtn.appendChild(cartBadge);

  // Set Profile Initials and load cart count from Database
  let user = null;
  const savedUser = localStorage.getItem("user");
  if (savedUser) {
    try {
      user = JSON.parse(savedUser);
      if (user && user.namaUser) {
        const names = user.namaUser.trim().split(" ");
        let initials = "";
        if (names.length > 0) {
          initials += names[0].charAt(0).toUpperCase();
        }
        if (names.length > 1) {
          initials += names[names.length - 1].charAt(0).toUpperCase();
        }
        profileInitials.textContent = initials || "MT";
        profileBadge.title = user.namaUser;

        // Load cart count from localStorage
        try {
          const cartKey = "cart_" + user.idUser;
          const cartItems = JSON.parse(localStorage.getItem(cartKey) || "[]");
          cartCount = cartItems.reduce((sum, item) => sum + item.jumlah, 0);
          localStorage.setItem("cartCount", cartCount);
          cartBadge.textContent = cartCount;
        } catch (e) {
          console.error("Error reading cart count:", e);
        }
      }
    } catch (e) {
      console.error("Error parsing user from localStorage:", e);
    }
  }

  // Click handler to redirect to profile page
  if (profileBadge) {
    profileBadge.addEventListener("click", () => {
      window.location.href = "/user/profile/index.html";
    });
  }

  // Helper: Emoji Mapping based on keywords
  function getProductEmoji(name, categoryId) {
    const lower = name.toLowerCase();
    if (lower.includes("laptop") || lower.includes("komputer") || lower.includes("asus") || lower.includes("vivobook")) return "💻";
    if (lower.includes("mouse")) return "🖱️";
    if (lower.includes("keyboard")) return "⌨️";
    if (lower.includes("monitor")) return "🖥️";
    if (lower.includes("headphone") || lower.includes("jbl") || lower.includes("earphone") || lower.includes("headset")) return "🎧";
    if (lower.includes("hp") || lower.includes("handphone") || lower.includes("phone")) return "📱";
    
    if (lower.includes("kaos") || lower.includes("baju") || lower.includes("t-shirt") || lower.includes("cotton")) return "👕";
    if (lower.includes("jaket") || lower.includes("denim") || lower.includes("erigo")) return "🧥";
    if (lower.includes("celana") || lower.includes("chino") || lower.includes("jeans")) return "👖";
    if (lower.includes("sepatu") || lower.includes("sneakers") || lower.includes("shoes") || lower.includes("canvas")) return "👟";
    if (lower.includes("tas") || lower.includes("ransel") || lower.includes("backpack")) return "🎒";

    if (lower.includes("kopi") || lower.includes("coffee") || lower.includes("gayo")) return "☕";
    if (lower.includes("keripik") || lower.includes("singkong") || lower.includes("snack") || lower.includes("maicih")) return "🍟";
    if (lower.includes("roti") || lower.includes("bread") || lower.includes("tawar")) return "🍞";
    if (lower.includes("cokelat") || lower.includes("chocolate") || lower.includes("silverqueen")) return "🍫";
    if (lower.includes("madu") || lower.includes("honey")) return "🍯";
    if (lower.includes("air") || lower.includes("mineral") || lower.includes("drink")) return "🥛";

    if (lower.includes("buku") || lower.includes("notes") || lower.includes("kiky")) return "📓";
    if (lower.includes("pulpen") || lower.includes("pen") || lower.includes("gel") || lower.includes("pilot")) return "🖊️";
    if (lower.includes("pensil") || lower.includes("pencil") || lower.includes("joyko")) return "✏️";
    if (lower.includes("sticky")) return "📄";
    if (lower.includes("map") || lower.includes("folder")) return "📁";

    if (lower.includes("blender") || lower.includes("mixer") || lower.includes("philips")) return "🌪️";
    if (lower.includes("meja")) return "🪑";
    if (lower.includes("lampu")) return "💡";
    if (lower.includes("sapu")) return "🧹";
    if (lower.includes("panci") || lower.includes("wajan")) return "🍳";

    // Fallback based on category ID
    switch (categoryId) {
      case "K0001": return "🔌";
      case "K0002": return "👕";
      case "K0003": return "🍎";
      case "K0004": return "✏️";
      case "K0005": return "🏠";
      default: return "📦";
    }
  }

  // Helper: Category Background Pastel Color
  function getCategoryColor(categoryId) {
    switch (categoryId) {
      case "K0001": return "#F0FFFE"; // Teal tint
      case "K0002": return "#FFFBEB"; // Yellow tint
      case "K0003": return "#FEF2F2"; // Red tint
      case "K0004": return "#F0F9FF"; // Blue tint
      case "K0005": return "#F0FDF4"; // Green tint
      default: return "#F3F4F6"; // Gray tint
    }
  }

  // Helper: Category Explorer Icon & Color mapping
  function getCategoryExplorerIcon(categoryId) {
    switch (categoryId) {
      case "K0001": return { icon: "🔌", color: "#1D4ED8" };
      case "K0002": return { icon: "👗", color: "#7C3AED" };
      case "K0003": return { icon: "🍕", color: "#D97706" };
      case "K0004": return { icon: "✏️", color: "#DB2777" };
      case "K0005": return { icon: "🏠", color: "#0F766E" };
      default: return { icon: "📦", color: "#6B7280" };
    }
  }

  // Fetch Data from APIs
  async function init() {
    try {
      // 1. Fetch Categories
      const catRes = await fetch("/api/kategori");
      categories = await catRes.json();

      // 2. Fetch Products
      const prodRes = await fetch("/api/produk");
      products = await prodRes.json();

      // 3. Render all UI components
      renderCategoryBar();
      renderProducts();
      renderCategoryExplorer();
    } catch (error) {
      console.error("Error loading dashboard data:", error);
      productsGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: #EF4444; padding: 20px; font-weight: 500;">Gagal memuat produk. Silakan coba beberapa saat lagi.</p>`;
    }
  }

  // Render Category Navigation Bar
  function renderCategoryBar() {
    categoryListContainer.innerHTML = "";

    // Add 'Semua Kategori' link
    const allLi = document.createElement("li");
    const allLink = document.createElement("a");
    allLink.href = "#";
    allLink.className = `category-link ${activeCategoryId === "all" ? "active" : ""}`;
    allLink.textContent = "Semua Kategori";
    allLink.addEventListener("click", (e) => {
      e.preventDefault();
      setActiveCategory("all");
    });
    allLi.appendChild(allLink);
    categoryListContainer.appendChild(allLi);

    // Add categories
    categories.forEach(cat => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = "#";
      link.className = `category-link ${activeCategoryId === cat.idKategori ? "active" : ""}`;
      link.textContent = cat.namaKategori;
      link.addEventListener("click", (e) => {
        e.preventDefault();
        setActiveCategory(cat.idKategori);
      });
      li.appendChild(link);
      categoryListContainer.appendChild(li);
    });
  }

  // Set Active Category and Re-render
  function setActiveCategory(catId) {
    activeCategoryId = catId;
    
    // Update Category nav bar active styles
    const links = categoryListContainer.querySelectorAll(".category-link");
    links.forEach(link => {
      const isAll = catId === "all" && link.textContent === "Semua Kategori";
      const matchedCat = categories.find(c => c.idKategori === catId);
      const isMatched = matchedCat && link.textContent === matchedCat.namaKategori;

      if (isAll || isMatched) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });

    renderProducts();
  }

  // Format Price as Rupiah
  function formatRupiah(number) {
    if (number === null || number === undefined) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(number);
  }

  // Render Product Cards Grid
  function renderProducts() {
    productsGrid.innerHTML = "";

    // Filter products
    const filteredProducts = activeCategoryId === "all"
      ? products
      : products.filter(p => p.idKategori === activeCategoryId);

    if (filteredProducts.length === 0) {
      productsGrid.innerHTML = `
        <div style="grid-column: 1/-1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; text-align: center; color: #4B5563; background: white; border-radius: 12px; border: 1px dashed var(--border-gray); width: 100%;">
          <span style="font-size: 40px; margin-bottom: 12px;">🔍</span>
          <h3 style="font-size: 16px; font-weight: 600; margin-bottom: 4px; color: var(--text-slate);">Tidak ada produk</h3>
          <p style="font-size: 13px; color: var(--text-gray-light); margin-bottom: 16px;">Produk untuk kategori ini belum tersedia.</p>
          <button id="btn-reset-filter" style="background-color: var(--primary-teal); color: white; border: none; padding: 8px 16px; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; transition: var(--transition-smooth);">Tampilkan Semua</button>
        </div>
      `;
      document.getElementById("btn-reset-filter")?.addEventListener("click", () => {
        setActiveCategory("all");
      });
      return;
    }

    filteredProducts.forEach(prod => {
      const categoryName = prod.kategori?.namaKategori || categories.find(c => c.idKategori === prod.idKategori)?.namaKategori || "Kategori";
      const emoji = getProductEmoji(prod.namaProduk, prod.idKategori);
      const bgColor = getCategoryColor(prod.idKategori);

      const article = document.createElement("article");
      article.className = "product-card";

      // Condition capitalisation
      const kondisiText = prod.kondisi ? (prod.kondisi.charAt(0).toUpperCase() + prod.kondisi.slice(1)) : "Baru";

      article.innerHTML = `
        <div class="product-hero-bg" style="background-color: ${bgColor};">
          <span class="product-emoji">${emoji}</span>
        </div>
        <div class="product-info">
          <span class="product-category">${categoryName}</span>
          <h3 class="product-name" title="${prod.namaProduk}">${prod.namaProduk}</h3>
          <span class="product-price">${formatRupiah(prod.harga)}</span>
          <div class="product-card-footer">
            <span class="product-rating">
              <span class="rating-badge">${kondisiText}</span>
              <span class="rating-count">(Stok: ${prod.stok})</span>
            </span>
            <button class="add-to-cart-btn">+ Keranjang</button>
          </div>
        </div>
      `;

      // Redirect to product detail page on card click
      article.addEventListener("click", (e) => {
        if (!e.target.closest(".add-to-cart-btn")) {
          window.location.href = `/user/detail-produk/index.html?idKategori=${prod.idKategori}&kodeProduk=${prod.kodeProduk}`;
        }
      });

      // Cart Add Action
      const btn = article.querySelector(".add-to-cart-btn");
      btn.addEventListener("click", () => {
        if (!user) {
          showToast("Silakan masuk (login) terlebih dahulu untuk menambahkan produk ke keranjang!");
          return;
        }

        try {
          const cartKey = "cart_" + user.idUser;
          let cartItems = [];
          try {
            cartItems = JSON.parse(localStorage.getItem(cartKey) || "[]");
          } catch (e) {
            cartItems = [];
          }

          const existingItemIndex = cartItems.findIndex(
            item => item.idKategori === prod.idKategori && item.kodeProduk === prod.kodeProduk
          );

          const currentQty = existingItemIndex !== -1 ? cartItems[existingItemIndex].jumlah : 0;
          const newQty = currentQty + 1;

          if (prod.stok < newQty) {
            showToast(`Stok terbatas! Hanya tersedia ${prod.stok} unit.`);
            return;
          }

          if (existingItemIndex !== -1) {
            cartItems[existingItemIndex].jumlah = newQty;
          } else {
            cartItems.push({
              idKategori: prod.idKategori,
              kodeProduk: prod.kodeProduk,
              namaProduk: prod.namaProduk,
              harga: Number(prod.harga),
              stok: prod.stok,
              kondisi: prod.kondisi,
              jumlah: 1
            });
          }

          localStorage.setItem(cartKey, JSON.stringify(cartItems));

          cartCount = cartItems.reduce((sum, item) => sum + item.jumlah, 0);
          localStorage.setItem("cartCount", cartCount);
          cartBadge.textContent = cartCount;

          cartBadge.style.transform = "scale(1.3)";
          setTimeout(() => {
            cartBadge.style.transform = "scale(1)";
          }, 300);

          showToast(`Berhasil menambahkan "${prod.namaProduk}" ke keranjang!`);
        } catch (err) {
          showToast(err.message);
        }
      });

      productsGrid.appendChild(article);
    });
  }

  // Render Category Explorer Tiles
  function renderCategoryExplorer() {
    categoriesGrid.innerHTML = "";

    categories.forEach(cat => {
      // Count products in this category
      const count = products.filter(p => p.idKategori === cat.idKategori).length;
      const { icon, color } = getCategoryExplorerIcon(cat.idKategori);

      const a = document.createElement("a");
      a.href = "#";
      a.className = "category-card";
      a.innerHTML = `
        <span class="cat-icon" style="color: ${color};">${icon}</span>
        <div class="cat-text">
          <h3 class="cat-name">${cat.namaKategori}</h3>
          <span class="cat-count">${count} produk</span>
        </div>
      `;

      a.addEventListener("click", (e) => {
        e.preventDefault();
        setActiveCategory(cat.idKategori);
        
        // Smooth scroll to products section
        document.querySelector(".section-container").scrollIntoView({
          behavior: "smooth"
        });
      });

      categoriesGrid.appendChild(a);
    });
  }

  // Toast Helper
  function showToast(message) {
    const toast = document.createElement("div");
    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      background-color: var(--dark-teal);
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      border-left: 4px solid var(--primary-teal);
      z-index: 1000;
      transform: translateY(100px);
      opacity: 0;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    `;
    toast.textContent = message;
    document.body.appendChild(toast);

    // Animate In
    setTimeout(() => {
      toast.style.transform = "translateY(0)";
      toast.style.opacity = "1";
    }, 10);

    // Animate Out & Destroy
    setTimeout(() => {
      toast.style.transform = "translateY(100px)";
      toast.style.opacity = "0";
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, 3000);
  }

  // Start app
  init();
});
