// public/user/checkout/app.js

document.addEventListener("DOMContentLoaded", async () => {
  let user = null;
  let checkoutItems = [];
  let subtotal = 0;
  let ongkir = 0;
  let diskon = 0;
  let total = 0;

  // DOM Elements
  const placeOrderBtn = document.querySelector(".place-order-btn");
  const changeBtn = document.querySelector(".change-btn");
  const promoInput = document.getElementById("promoInput");
  const applyPromoBtn = document.getElementById("applyPromoBtn");
  const promoFeedback = document.getElementById("promoFeedback");

  // Load active user from localStorage
  const savedUser = localStorage.getItem("user");
  if (!savedUser) {
    alert("Silakan masuk (login) terlebih dahulu!");
    window.location.href = "../../auth/login-register/index.html";
    return;
  }

  try {
    user = JSON.parse(savedUser);
  } catch (e) {
    console.error("Error parsing user from localStorage:", e);
    alert("Sesi bermasalah. Silakan login kembali!");
    window.location.href = "../../auth/login-register/index.html";
    return;
  }

  // Load checkout items from localStorage
  const checkoutItemsRaw = localStorage.getItem("checkoutItems");
  if (!checkoutItemsRaw) {
    alert("Tidak ada produk untuk checkout!");
    window.location.href = "../keranjang/index.html";
    return;
  }

  try {
    checkoutItems = JSON.parse(checkoutItemsRaw);
  } catch (e) {
    console.error("Error parsing checkout items:", e);
    alert("Data keranjang belanja bermasalah.");
    window.location.href = "../keranjang/index.html";
    return;
  }

  if (checkoutItems.length === 0) {
    alert("Pilih produk di keranjang terlebih dahulu!");
    window.location.href = "../keranjang/index.html";
    return;
  }

  // Format Rupiah helper
  function formatRupiah(number) {
    if (number === null || number === undefined) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(number);
  }

  // Product category pastel color helper
  function getCategoryColor(categoryId) {
    switch (categoryId) {
      case "K0001":
        return "#F0FFFE"; // Teal tint
      case "K0002":
        return "#FFFBEB"; // Yellow tint
      case "K0003":
        return "#FEF2F2"; // Red tint
      case "K0004":
        return "#F0F9FF"; // Blue tint
      case "K0005":
        return "#F0FDF4"; // Green tint
      default:
        return "#F3F4F6"; // Gray tint
    }
  }

  // Product emoji helper
  function getProductEmoji(name, categoryId) {
    const lower = name.toLowerCase();
    if (
      lower.includes("laptop") ||
      lower.includes("komputer") ||
      lower.includes("asus") ||
      lower.includes("vivobook")
    )
      return "💻";
    if (lower.includes("mouse")) return "🖱️";
    if (lower.includes("keyboard")) return "⌨️";
    if (lower.includes("monitor")) return "🖥️";
    if (
      lower.includes("headphone") ||
      lower.includes("jbl") ||
      lower.includes("earphone") ||
      lower.includes("headset")
    )
      return "🎧";
    if (
      lower.includes("hp") ||
      lower.includes("handphone") ||
      lower.includes("phone")
    )
      return "📱";

    if (
      lower.includes("kaos") ||
      lower.includes("baju") ||
      lower.includes("t-shirt") ||
      lower.includes("cotton")
    )
      return "👕";
    if (
      lower.includes("jaket") ||
      lower.includes("denim") ||
      lower.includes("erigo")
    )
      return "🧥";
    if (
      lower.includes("celana") ||
      lower.includes("chino") ||
      lower.includes("jeans")
    )
      return "👖";
    if (
      lower.includes("sepatu") ||
      lower.includes("sneakers") ||
      lower.includes("shoes") ||
      lower.includes("canvas")
    )
      return "👟";
    if (
      lower.includes("tas") ||
      lower.includes("ransel") ||
      lower.includes("backpack")
    )
      return "🎒";

    if (
      lower.includes("kopi") ||
      lower.includes("coffee") ||
      lower.includes("gayo")
    )
      return "☕";
    if (
      lower.includes("keripik") ||
      lower.includes("singkong") ||
      lower.includes("snack") ||
      lower.includes("maicih")
    )
      return "🍟";
    if (
      lower.includes("roti") ||
      lower.includes("bread") ||
      lower.includes("tawar")
    )
      return "🍞";
    if (
      lower.includes("cokelat") ||
      lower.includes("chocolate") ||
      lower.includes("silverqueen")
    )
      return "🍫";
    if (lower.includes("madu") || lower.includes("honey")) return "🍯";
    if (
      lower.includes("air") ||
      lower.includes("mineral") ||
      lower.includes("drink")
    )
      return "🥛";

    if (
      lower.includes("buku") ||
      lower.includes("notes") ||
      lower.includes("kiky")
    )
      return "📓";
    if (
      lower.includes("pulpen") ||
      lower.includes("pen") ||
      lower.includes("gel") ||
      lower.includes("pilot")
    )
      return "🖊️";
    if (
      lower.includes("pensil") ||
      lower.includes("pencil") ||
      lower.includes("joyko")
    )
      return "✏️";
    if (lower.includes("sticky")) return "📄";
    if (lower.includes("map") || lower.includes("folder")) return "📁";

    if (
      lower.includes("blender") ||
      lower.includes("mixer") ||
      lower.includes("philips")
    )
      return "🌪️";
    if (lower.includes("meja")) return "🪑";
    if (lower.includes("lampu")) return "💡";
    if (lower.includes("sapu")) return "🧹";
    if (lower.includes("panci") || lower.includes("wajan")) return "🍳";

    switch (categoryId) {
      case "K0001":
        return "🔌";
      case "K0002":
        return "👕";
      case "K0003":
        return "🍎";
      case "K0004":
        return "✏️";
      case "K0005":
        return "🏠";
      default:
        return "📦";
    }
  }

  // Fetch the latest user profile details (includes delivery address)
  async function fetchUserProfile() {
    try {
      const response = await fetch(`/api/users/${user.idUser}`);
      if (response.ok) {
        return await response.json();
      }
    } catch (e) {
      console.error("Gagal mengambil data profil terbaru:", e);
    }
    return user;
  }

  // Render shipping address dynamically
  function renderAddress(userProfile) {
    const addressDetailsElement = document.querySelector(".address-details");
    const recipientInfoElement = document.querySelector(".recipient-info");

    if (!addressDetailsElement || !recipientInfoElement) return;

    if (!userProfile.alamatPengiriman) {
      recipientInfoElement.textContent = `${userProfile.namaUser || "Pelanggan"} · ${userProfile.noTelepon || "-"}`;
      addressDetailsElement.innerHTML = `<span style="color: #EF4444; font-weight: 600;">⚠️ Alamat pengiriman belum diatur.</span> <a href="../profile/index.html" style="color: #0F766E; text-decoration: underline; font-weight: 500; margin-left: 8px;">Atur Alamat Sekarang</a>`;
      return;
    }

    try {
      const address = JSON.parse(userProfile.alamatPengiriman);
      recipientInfoElement.textContent = `${address.recipientName || userProfile.namaUser} · ${address.phone || userProfile.noTelepon || "-"}`;

      const parts = [
        address.fullAddress,
        address.district ? `Kec. ${address.district}` : "",
        address.city,
        address.province,
        address.postalCode,
      ].filter(Boolean);

      addressDetailsElement.textContent = parts.join(", ");
    } catch (e) {
      // Fallback if not JSON
      recipientInfoElement.textContent = `${userProfile.namaUser || "Pelanggan"} · ${userProfile.noTelepon || "-"}`;
      addressDetailsElement.textContent = userProfile.alamatPengiriman;
    }
  }

  // Render product summary and list
  function renderCheckoutItems() {
    const container = document.querySelector(".checkout-items-container");
    const summaryList = document.querySelector(".items-summary-list");

    if (!container) return;

    container.innerHTML = "";
    if (summaryList) summaryList.innerHTML = "";

    let totalQty = 0;

    checkoutItems.forEach((item) => {
      const emoji = getProductEmoji(item.namaProduk, item.idKategori);
      const bgColor = getCategoryColor(item.idKategori);
      const itemTotal = item.harga * item.jumlah;
      totalQty += item.jumlah;

      // Render checkout item article
      const article = document.createElement("article");
      article.className = "checkout-item";
      article.innerHTML = `
        <div class="item-product-info">
          <div class="item-image-wrapper" style="background-color: ${bgColor};">
            <span class="item-emoji">${emoji}</span>
          </div>
          <div class="item-details">
            <h3 class="item-name">${item.namaProduk}</h3>
            <span class="item-unit-price">${formatRupiah(item.harga)} ${item.jumlah > 1 ? `<small class="text-muted">(${item.jumlah} pcs × ${formatRupiah(item.harga)})</small>` : ""}</span>
          </div>
        </div>
        <div class="item-quantity-display">
          <button class="qty-btn" disabled>−</button>
          <span class="qty-value">${item.jumlah}</span>
          <button class="qty-btn" disabled>+</button>
        </div>
        <div class="item-total-price">${formatRupiah(itemTotal)}</div>
      `;
      container.appendChild(article);

      // Render right summary card list bullet
      if (summaryList) {
        const li = document.createElement("li");
        li.textContent = `• ${item.namaProduk} ×${item.jumlah}`;
        summaryList.appendChild(li);
      }
    });

    // Update section title
    const listTitle = document.querySelector(".list-title");
    if (listTitle) {
      listTitle.textContent = `🛍️ Produk (${totalQty} item)`;
    }
  }

  let appliedPromo = null;

  // Calculate Subtotal, Ongkir, Diskon, and Total
  function calculateTotals() {
    subtotal = checkoutItems.reduce(
      (sum, item) => sum + item.harga * item.jumlah,
      0,
    );

    const activeExpeditionRadio = document.querySelector(
      'input[name="expedition"]:checked',
    );
    ongkir = activeExpeditionRadio
      ? parseInt(activeExpeditionRadio.value, 10)
      : 0;

    // Hitung diskon secara dinamis berdasarkan promo yang diterapkan
    diskon = 0;
    if (appliedPromo === "DISKON10") {
      diskon = Math.round(subtotal * 0.1);
    } else if (appliedPromo === "HEMAT50") {
      diskon = Math.round(subtotal * 0.5);
    } else if (appliedPromo === "TOKOGUE") {
      diskon = Math.min(20000, subtotal);
    } else if (appliedPromo === "HEMAT001") {
      diskon = Math.round(subtotal * 0.1);
    }

    total = Math.max(0, subtotal + ongkir - diskon);

    const subtotalLabel = document.querySelector(
      ".summary-row:nth-of-type(1) .summary-label",
    );
    const subtotalValue = document.querySelector(
      ".summary-row:nth-of-type(1) .summary-value",
    );
    const shippingLabel = document.querySelector(
      ".summary-row:nth-of-type(2) .summary-label",
    );
    const shippingValue = document.querySelector(
      ".summary-row:nth-of-type(2) .summary-value",
    );
    const discountValue = document.getElementById("discountSummaryValue");
    const totalValue = document.querySelector(".summary-total-value");

    const totalCount = checkoutItems.reduce(
      (sum, item) => sum + item.jumlah,
      0,
    );

    if (subtotalLabel)
      subtotalLabel.textContent = `Subtotal (${totalCount} produk)`;
    if (subtotalValue) subtotalValue.textContent = formatRupiah(subtotal);

    if (shippingLabel && activeExpeditionRadio) {
      const selectedLabel = activeExpeditionRadio.closest(
        ".custom-radio-option",
      );
      const courierName = selectedLabel
        ? selectedLabel.querySelector(".option-name").textContent
        : "Kurir";
      shippingLabel.textContent = `Ongkos Kirim (${courierName})`;
    }
    if (shippingValue) {
      shippingValue.textContent =
        ongkir === 0 ? "GRATIS" : formatRupiah(ongkir);
    }
    if (discountValue) {
      discountValue.textContent =
        diskon === 0 ? "Rp 0" : `−${formatRupiah(diskon)}`;
    }
    if (totalValue) {
      totalValue.textContent = formatRupiah(total);
    }
  }

  // Set Profile initials in header badge
  function renderProfileInitials(userProfile) {
    const profileInitials = document.querySelector(".profile-initials");
    const profileBadge = document.querySelector(".profile-badge");
    if (profileInitials && userProfile.namaUser) {
      const names = userProfile.namaUser.trim().split(" ");
      let initials = "";
      if (names.length > 0) initials += names[0].charAt(0).toUpperCase();
      if (names.length > 1)
        initials += names[names.length - 1].charAt(0).toUpperCase();
      profileInitials.textContent = initials || "MT";
      if (profileBadge) profileBadge.title = userProfile.namaUser;
    }
  }

  // Listeners for Radio Buttons
  function initRadioListeners() {
    const expeditionRadios = document.querySelectorAll(
      'input[name="expedition"]',
    );
    expeditionRadios.forEach((radio) => {
      radio.addEventListener("change", (e) => {
        expeditionRadios.forEach((r) => {
          r.closest(".custom-radio-option").classList.remove("selected");
        });
        if (e.target.checked) {
          e.target.closest(".custom-radio-option").classList.add("selected");
        }
        calculateTotals();
      });
    });

    const paymentRadios = document.querySelectorAll(
      'input[name="payment_method"]',
    );
    paymentRadios.forEach((radio) => {
      radio.addEventListener("change", (e) => {
        paymentRadios.forEach((r) => {
          r.closest(".custom-radio-option").classList.remove("selected");
        });
        if (e.target.checked) {
          e.target.closest(".custom-radio-option").classList.add("selected");
        }
      });
    });
  }

  // Change address redirection
  if (changeBtn) {
    changeBtn.addEventListener("click", () => {
      window.location.href = "../profile/index.html";
    });
  }

  // Submit order place
  async function handleOrderPlacement() {
    const addressDetailsElement = document.querySelector(".address-details");
    if (
      addressDetailsElement &&
      addressDetailsElement.textContent.includes("belum diatur")
    ) {
      showToast(
        "Silakan atur alamat pengiriman terlebih dahulu di profil Anda!",
      );
      return;
    }

    placeOrderBtn.style.pointerEvents = "none";
    placeOrderBtn.textContent = "Memproses Pesanan...";

    const payload = {
      idUser: user.idUser,
      ongkir: ongkir,
      diskon: diskon,
      promoCode: appliedPromo,
      items: checkoutItems.map((item) => ({
        idKategori: item.idKategori,
        kodeProduk: item.kodeProduk,
        jumlah: item.jumlah,
      })),
    };

    try {
      const response = await fetch("/api/pesanan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Gagal membuat pesanan.");
      }

      // Update local user isDiskon status in localStorage based on spend and promo used
      const qualifiesForNextDiskon = (subtotal + ongkir >= 300000);
      if (appliedPromo === "HEMAT001") {
        user.isDiskon = qualifiesForNextDiskon;
      } else {
        user.isDiskon = user.isDiskon || qualifiesForNextDiskon;
      }
      localStorage.setItem("user", JSON.stringify(user));

      showToast(
        "Pesanan berhasil dibuat! Mengalihkan ke Pembayaran...",
        "success",
      );

      // Delete checked items from database cart
      await Promise.all(
        checkoutItems.map((item) =>
          fetch(
            `/api/keranjang/${user.idUser}/${item.idKategori}/${item.kodeProduk}`,
            {
              method: "DELETE",
            },
          ),
        ),
      );

      // Calculate Deadline payment time (e.g. 24 hours later)
      const deadlineDate = new Date(
        new Date().getTime() + 1 * 24 * 60 * 60 * 1000,
      );
      const formattedDeadline = deadlineDate.toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

      const currentTime = new Date().toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      const selectedPaymentEl = document.querySelector('input[name="payment_method"]:checked');
      const paymentMethodValue = selectedPaymentEl ? selectedPaymentEl.value : 'cod';
      const isTransfer = paymentMethodValue === 'transfer';

      const selesaiPembayaranData = {
        idPesanan: result.data.idPesanan,
        statusPembayaran: "Belum Bayar",
        totalBayar: subtotal + ongkir - diskon,
        subtotal: subtotal,
        ongkir: ongkir,
        diskon: diskon,
        metodePembayaran: isTransfer ? "Transfer Bank" : "Cash on Delivery (COD)",
        waktuLunas: currentTime,
        batasWaktu: formattedDeadline,
        alamatPengiriman: userProfile?.alamatPengiriman
          ? (() => {
              try {
                const addr = JSON.parse(userProfile.alamatPengiriman);
                return `${addr.fullAddress}, ${addr.district ? "Kec. " + addr.district + ", " : ""}${addr.city}, ${addr.province} ${addr.postalCode}`;
              } catch {
                return userProfile.alamatPengiriman;
              }
            })()
          : "Alamat tidak tersedia",
        emailCustomer: userProfile?.email || user.email || "-",
        items: result.data.detailPesanan.map((detail) => ({
          icon: getProductEmoji(detail.produk.namaProduk, detail.idKategori),
          nama: detail.produk.namaProduk,
          jumlah: detail.jumlah,
          harga: Number(detail.hargaPerProduk),
        })),
      };

      // Save order details to localStorage for selesai-pembayaran/app.js & pembayaran/app.js
      localStorage.setItem(
        "selesaiPembayaranOrder",
        JSON.stringify(selesaiPembayaranData),
      );

      // Remove checkout cache
      localStorage.removeItem("checkoutItems");

      // Redirect based on selected payment method
      setTimeout(() => {
        if (isTransfer) {
          window.location.href = `../pembayaran/index.html`;
        } else {
          window.location.href = `../selesai-pembayaran/index.html`;
        }
      }, 1500);
    } catch (e) {
      showToast(e.message);
      placeOrderBtn.style.pointerEvents = "auto";
      placeOrderBtn.textContent = "🔒 Pesan Sekarang";
    }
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

  // Promo code event handler
  function initPromoListener() {
    if (!applyPromoBtn || !promoInput || !promoFeedback) return;

    applyPromoBtn.addEventListener("click", () => {
      const code = promoInput.value.trim().toUpperCase();

      if (!code) {
        promoFeedback.style.display = "block";
        promoFeedback.style.color = "#EF4444";
        promoFeedback.textContent = "Masukkan kode promo terlebih dahulu.";
        return;
      }

      if (code === "DISKON10") {
        appliedPromo = "DISKON10";
        promoFeedback.style.display = "block";
        promoFeedback.style.color = "#16A34A";
        promoFeedback.textContent =
          "Kode DISKON10 berhasil diterapkan! (Diskon 10%)";
      } else if (code === "HEMAT50") {
        appliedPromo = "HEMAT50";
        promoFeedback.style.display = "block";
        promoFeedback.style.color = "#16A34A";
        promoFeedback.textContent =
          "Kode HEMAT50 berhasil diterapkan! (Diskon 50%)";
      } else if (code === "TOKOGUE") {
        appliedPromo = "TOKOGUE";
        promoFeedback.style.display = "block";
        promoFeedback.style.color = "#16A34A";
        promoFeedback.textContent =
          "Kode TOKOGUE berhasil diterapkan! (Potongan Rp 20.000)";
      } else if (code === "HEMAT001") {
        // Check if user has isDiskon=true eligibility
        if (
          typeof userProfile !== "undefined" &&
          userProfile &&
          userProfile.isDiskon
        ) {
          appliedPromo = "HEMAT001";
          promoFeedback.style.display = "block";
          promoFeedback.style.color = "#16A34A";
          promoFeedback.textContent =
            "Kode HEMAT001 berhasil diterapkan! (Diskon 10%)";
        } else {
          appliedPromo = null;
          promoFeedback.style.display = "block";
          promoFeedback.style.color = "#EF4444";
          promoFeedback.textContent =
            "Anda belum memenuhi syarat kupon HEMAT001. Belanja minimal Rp 300.000 terlebih dahulu.";
        }
      } else {
        appliedPromo = null;
        promoFeedback.style.display = "block";
        promoFeedback.style.color = "#EF4444";
        promoFeedback.textContent = "Kode promo tidak valid.";
      }

      calculateTotals();
    });
  }

  // Initialization Flow
  const userProfile = await fetchUserProfile();
  renderProfileInitials(userProfile);
  renderAddress(userProfile);
  renderCheckoutItems();
  calculateTotals();
  initRadioListeners();
  initPromoListener();

  if (placeOrderBtn) {
    placeOrderBtn.addEventListener("click", handleOrderPlacement);
  }

  // Update Cart Badge Count from localStorage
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

  initCartBadge();
});
