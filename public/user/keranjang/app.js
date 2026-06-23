// public/user/keranjang/app.js

document.addEventListener("DOMContentLoaded", () => {
  let cartItems = [];
  let user = null;

  // DOM Elements
  const cartItemsContainer = document.querySelector(".cart-items-container");
  const selectAllCheckbox = document.getElementById("checkbox-select-all");
  const summaryTotalHarga = document.querySelector(".summary-row:not(.font-green) .summary-value");
  const summaryTotalBelanja = document.querySelector(".summary-total-value");
  const selectedSummaryText = document.querySelector(".selected-summary-text");
  const checkoutBtn = document.querySelector(".checkout-btn");
  const profileBadge = document.querySelector(".profile-badge");
  const profileInitials = document.querySelector(".profile-initials");
  const cartBtn = document.querySelector(".cart-btn");

  // Load User Info
  const savedUser = localStorage.getItem("user");
  if (savedUser) {
    try {
      user = JSON.parse(savedUser);
      if (user && user.namaUser) {
        const names = user.namaUser.trim().split(" ");
        let initials = "";
        if (names.length > 0) initials += names[0].charAt(0).toUpperCase();
        if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
        profileInitials.textContent = initials || "MT";
        profileBadge.title = user.namaUser;
      }
    } catch (e) {
      console.error("Error parsing user info:", e);
    }
  }

  // Helper: Format Rupiah
  function formatRupiah(number) {
    if (number === null || number === undefined) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(number);
  }

  // Helper: Emoji Mapping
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

  // Helper: save & load checked state mappings from localStorage (UI states)
  function saveCheckedState() {
    const checkedMap = {};
    cartItems.forEach(item => {
      checkedMap[`${item.idKategori}_${item.kodeProduk}`] = item.checked;
    });
    localStorage.setItem("cartCheckedMap", JSON.stringify(checkedMap));
  }

  function loadCheckedState() {
    const savedChecked = localStorage.getItem("cartCheckedMap");
    let checkedMap = {};
    if (savedChecked) {
      try { checkedMap = JSON.parse(savedChecked); } catch (e) {}
    }
    cartItems.forEach(item => {
      const key = `${item.idKategori}_${item.kodeProduk}`;
      item.checked = checkedMap[key] !== undefined ? checkedMap[key] : true;
    });
  }

  // Initialize and load items from backend API
  async function loadCart() {
    if (!user) {
      cartItems = [];
      updateCartHeaderBadge();
      renderCartItems();
      calculateSummary();
      return;
    }

    try {
      const res = await fetch(`/api/keranjang/${user.idUser}`);
      if (res.ok) {
        cartItems = await res.json();
      } else {
        cartItems = [];
      }
    } catch (e) {
      console.error("Error fetching cart items:", e);
      cartItems = [];
    }

    loadCheckedState();
    updateCartHeaderBadge();
    renderCartItems();
    calculateSummary();
  }

  // Update navbar cart count
  function updateCartHeaderBadge() {
    const totalQty = cartItems.reduce((sum, item) => sum + item.jumlah, 0);
    localStorage.setItem("cartCount", totalQty);
    
    // Find or create cart count badge in header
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
      `;
      cartBtn.appendChild(headerBadge);
    }
    headerBadge.textContent = totalQty;
  }

  // Render all item cards
  function renderCartItems() {
    cartItemsContainer.innerHTML = "";

    if (cartItems.length === 0) {
      cartItemsContainer.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; text-align: center; color: #4B5563; background: white; border-radius: 12px; border: 1px dashed var(--border-gray); width: 100%;">
          <span style="font-size: 48px; margin-bottom: 16px;">🛒</span>
          <h3 style="font-size: 18px; font-weight: 600; margin-bottom: 4px; color: var(--text-slate);">Keranjang Belanja Kosong</h3>
          <p style="font-size: 14px; color: var(--text-gray-light); margin-bottom: 24px;">Anda belum menambahkan produk apa pun ke keranjang.</p>
          <a href="../dashboard/index.html" style="background-color: var(--medium-teal); color: white; border: none; padding: 10px 20px; border-radius: 6px; font-size: 13px; font-weight: 600; text-decoration: none; transition: var(--transition-smooth); display: inline-block;">Mulai Belanja</a>
        </div>
      `;
      selectAllCheckbox.checked = false;
      selectAllCheckbox.disabled = true;
      return;
    }

    selectAllCheckbox.disabled = false;

    cartItems.forEach((item, index) => {
      const emoji = getProductEmoji(item.namaProduk, item.idKategori);
      const bgColor = getCategoryColor(item.idKategori);
      const unitPriceFormatted = formatRupiah(item.harga);
      const totalPriceFormatted = formatRupiah(item.harga * item.jumlah);

      const article = document.createElement("article");
      article.className = `cart-item ${item.checked ? "" : "unchecked"}`;
      article.innerHTML = `
        <div class="item-selection">
          <label class="custom-checkbox-container">
            <input type="checkbox" class="item-checkbox" ${item.checked ? "checked" : ""} data-index="${index}">
            <span class="checkmark"></span>
          </label>
        </div>
        
        <div class="item-product-info">
          <div class="item-image-wrapper" style="background-color: ${bgColor};">
            <span class="item-emoji">${emoji}</span>
          </div>
          <div class="item-details">
            <h3 class="item-name">${item.namaProduk}</h3>
            <span class="item-unit-price">${unitPriceFormatted}</span>
          </div>
        </div>

        <div class="item-quantity-control">
          <button class="qty-btn btn-minus" data-index="${index}">−</button>
          <span class="qty-value">${item.jumlah}</span>
          <button class="qty-btn btn-plus" data-index="${index}">+</button>
        </div>

        <div class="item-total-price ${item.checked ? "" : "text-muted"}">
          ${totalPriceFormatted}
        </div>

        <div class="item-action">
          <button class="delete-btn" data-index="${index}" aria-label="Hapus produk">
            <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
            </svg>
          </button>
        </div>
      `;

      // Event listeners for this card
      // 1. Checkbox toggle
      article.querySelector(".item-checkbox").addEventListener("change", (e) => {
        cartItems[index].checked = e.target.checked;
        saveCheckedState();
        calculateSummary();
        updateSelectAllCheckboxState();
      });

      // 2. Quantity decrement (-)
      article.querySelector(".btn-minus").addEventListener("click", async (e) => {
        const item = cartItems[index];
        if (item.jumlah > 1) {
          const newQty = item.jumlah - 1;
          try {
            const res = await fetch(`/api/keranjang/${user.idUser}/${item.idKategori}/${item.kodeProduk}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ jumlah: newQty })
            });
            if (!res.ok) {
              const err = await res.json();
              throw new Error(err.error || "Gagal memperbarui jumlah.");
            }
            item.jumlah = newQty;
            updateCartHeaderBadge();
            renderCartItems();
            calculateSummary();
          } catch (err) {
            showToast(err.message);
          }
        }
      });

      // 3. Quantity increment (+)
      article.querySelector(".btn-plus").addEventListener("click", async (e) => {
        const item = cartItems[index];
        const newQty = item.jumlah + 1;
        
        try {
          const res = await fetch(`/api/keranjang/${user.idUser}/${item.idKategori}/${item.kodeProduk}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jumlah: newQty })
          });
          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || "Gagal memperbarui jumlah.");
          }
          item.jumlah = newQty;
          updateCartHeaderBadge();
          renderCartItems();
          calculateSummary();
        } catch (err) {
          showToast(err.message);
        }
      });

      // 4. Delete item
      article.querySelector(".delete-btn").addEventListener("click", async (e) => {
        const item = cartItems[index];
        const name = item.namaProduk;
        try {
          const res = await fetch(`/api/keranjang/${user.idUser}/${item.idKategori}/${item.kodeProduk}`, {
            method: "DELETE"
          });
          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || "Gagal menghapus produk.");
          }
          cartItems.splice(index, 1);
          updateCartHeaderBadge();
          renderCartItems();
          calculateSummary();
          showToast(`"${name}" dihapus dari keranjang.`);
        } catch (err) {
          showToast(err.message);
        }
      });

      cartItemsContainer.appendChild(article);
    });

    updateSelectAllCheckboxState();
  }

  // Update Select All Checkbox based on individual check states
  function updateSelectAllCheckboxState() {
    if (cartItems.length === 0) return;
    const allChecked = cartItems.every(item => item.checked);
    selectAllCheckbox.checked = allChecked;
  }

  // Dummy function for backward compatibility
  function saveCartToStorage() {
    saveCheckedState();
  }

  // Calculate order totals and update summary panel
  function calculateSummary() {
    const checkedItems = cartItems.filter(item => item.checked);
    const subtotal = checkedItems.reduce((sum, item) => sum + (item.harga * item.jumlah), 0);
    const totalCount = checkedItems.reduce((sum, item) => sum + item.jumlah, 0);

    summaryTotalHarga.textContent = formatRupiah(subtotal);
    summaryTotalBelanja.textContent = formatRupiah(subtotal);
    selectedSummaryText.textContent = `${checkedItems.length} produk dipilih`;

    if (checkedItems.length === 0) {
      checkoutBtn.style.opacity = "0.6";
      checkoutBtn.style.pointerEvents = "none";
    } else {
      checkoutBtn.style.opacity = "1";
      checkoutBtn.style.pointerEvents = "auto";
    }
  }

  // Select All Checkbox Handler
  selectAllCheckbox.addEventListener("change", (e) => {
    const isChecked = e.target.checked;
    cartItems.forEach(item => item.checked = isChecked);
    saveCheckedState();
    renderCartItems();
    calculateSummary();
  });

  // Checkout POST handler
  checkoutBtn.addEventListener("click", async (e) => {
    e.preventDefault();

    const checkedItems = cartItems.filter(item => item.checked);
    if (checkedItems.length === 0) {
      showToast("Pilih minimal 1 produk untuk checkout!");
      return;
    }

    if (!user) {
      showToast("Silakan masuk (login) terlebih dahulu untuk membuat pesanan!");
      return;
    }

    // Disable checkout button to prevent double-clicks
    checkoutBtn.style.pointerEvents = "none";
    checkoutBtn.textContent = "Memproses...";

    // Build payload matching backend requirements
    const payload = {
      idUser: user.idUser,
      ongkir: 15000, // Ongkir default
      items: checkedItems.map(item => ({
        idKategori: item.idKategori,
        kodeProduk: item.kodeProduk,
        jumlah: item.jumlah
      }))
    };

    try {
      const response = await fetch("/api/pesanan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Gagal memproses transaksi.");
      }

      showToast("Checkout berhasil! Mengalihkan ke halaman Pesanan Saya...", "success");

      // Delete checked items from database cart
      await Promise.all(checkedItems.map(item =>
        fetch(`/api/keranjang/${user.idUser}/${item.idKategori}/${item.kodeProduk}`, {
          method: "DELETE"
        })
      ));

      // Filter out purchased items from client-side array
      cartItems = cartItems.filter(item => !item.checked);
      saveCheckedState();
      updateCartHeaderBadge();

      // Clear search options / cart variables and redirect
      setTimeout(() => {
        window.location.href = "../pesanan/index.html";
      }, 1500);

    } catch (err) {
      showToast(err.message);
      // Re-enable checkout button
      checkoutBtn.style.pointerEvents = "auto";
      checkoutBtn.textContent = "Lanjut ke Checkout \u2192";
    }
  });

  // Toast Helper
  function showToast(message, type = "error") {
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
      border-left: 4px solid ${type === "success" ? "#10B981" : "var(--primary-teal)"};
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

  // Load Cart Items initially
  loadCart();
});
