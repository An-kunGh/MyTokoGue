document.addEventListener("DOMContentLoaded", () => {
  // 1. User Initials and Profile Click Logic
  const profileBadge = document.getElementById("profile-btn");
  const profileInitials = document.querySelector(".profile-initials");
  const cartBtn = document.querySelector(".cart-btn");

  let user = null;
  let cartCount = parseInt(localStorage.getItem("cartCount") || "0", 10);

  // Setup Cart count badge on navbar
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
        if (profileInitials) {
          profileInitials.textContent = initials || "AZ";
        }
        if (profileBadge) {
          profileBadge.title = user.namaUser;
        }

        // Load cart count from API
        fetch(`/api/keranjang/${user.idUser}`)
          .then(r => r.json())
          .then(data => {
            cartCount = (data.items || []).reduce((s, i) => s + i.jumlah, 0);
            localStorage.setItem("cartCount", cartCount);
            cartBadge.textContent = cartCount;
          })
          .catch(() => {});
      }
    } catch (e) {
      console.error("Error parsing user from localStorage:", e);
    }
  }

  if (profileBadge) {
    profileBadge.addEventListener("click", () => {
      window.location.href = "../profile/index.html";
    });
  }

  // Helper: format number to Rupiah currency
  function formatRupiah(number) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(number).replace("IDR", "Rp").trim();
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
    if (lower.includes("powerbank") || lower.includes("charger")) return "🔋";
    if (lower.includes("speaker")) return "🔊";
    
    if (lower.includes("kaos") || lower.includes("baju") || lower.includes("t-shirt") || lower.includes("cotton")) return "👕";
    if (lower.includes("jaket") || lower.includes("denim") || lower.includes("erigo")) return "🧥";
    if (lower.includes("celana") || lower.includes("chino") || lower.includes("jeans")) return "👖";
    if (lower.includes("sepatu") || lower.includes("sneakers") || lower.includes("shoes") || lower.includes("canvas")) return "👟";
    if (lower.includes("tas") || lower.includes("ransel") || lower.includes("backpack") || lower.includes("eiger")) return "🎒";
    if (lower.includes("flanel") || lower.includes("kemeja")) return "👔";

    if (lower.includes("kopi") || lower.includes("coffee") || lower.includes("gayo")) return "☕";
    if (lower.includes("keripik") || lower.includes("singkong") || lower.includes("snack") || lower.includes("maicih")) return "🍟";
    if (lower.includes("roti") || lower.includes("bread") || lower.includes("tawar")) return "🍞";
    if (lower.includes("cokelat") || lower.includes("silverqueen") || lower.includes("almond")) return "🍫";
    if (lower.includes("madu")) return "🍯";
    if (lower.includes("mie") || lower.includes("indomie") || lower.includes("noodles")) return "🍜";
    if (lower.includes("susu") || lower.includes("milk") || lower.includes("ultra")) return "🥛";

    if (lower.includes("buku") || lower.includes("tulis") || lower.includes("kiky")) return "📓";
    if (lower.includes("pulpen") || lower.includes("gel") || lower.includes("pilot")) return "🖊️";
    if (lower.includes("pensil") || lower.includes("joyko")) return "✏️";
    if (lower.includes("sticky") || lower.includes("notes") || lower.includes("3m")) return "🗒️";
    if (lower.includes("gunting")) return "✂️";

    if (lower.includes("blender")) return "🥤";
    if (lower.includes("magic") || lower.includes("com") || lower.includes("rice")) return "🍚";
    if (lower.includes("kipas") || lower.includes("fan") || lower.includes("cosmos")) return "🌀";
    if (lower.includes("pisau") || lower.includes("kitchen")) return "🔪";
    if (lower.includes("sapu") || lower.includes("nagata") || lower.includes("pengki")) return "🧹";

    // Fallbacks
    if (categoryId === "K0001") return "🔌";
    if (categoryId === "K0002") return "👕";
    if (categoryId === "K0003") return "🍞";
    if (categoryId === "K0004") return "✏️";
    if (categoryId === "K0005") return "🏠";
    return "📦";
  }

  // 2. Parse Product identifiers from URL
  const urlParams = new URLSearchParams(window.location.search);
  let idKategori = urlParams.get("idKategori");
  let kodeProduk = urlParams.get("kodeProduk");

  // Fallback to URL path structure e.g., /detail-produk/K0001/P0001
  if (!idKategori || !kodeProduk) {
    const paths = window.location.pathname.split("/");
    // path elements: ["", "detail-produk", "K0001", "P0001"]
    const detailIndex = paths.indexOf("detail-produk");
    if (detailIndex !== -1 && paths.length > detailIndex + 2) {
      idKategori = paths[detailIndex + 1];
      kodeProduk = paths[detailIndex + 2];
    }
  }

  // Absolute fallback if no query param / path param is available (loads first product)
  if (!idKategori || !kodeProduk) {
    idKategori = "K0001";
    kodeProduk = "P0005"; // Headphone Wireless JBL Tune 510BT
  }

  // DOM Elements for Product Details
  const mainEmoji = document.getElementById("main-emoji");
  const thumbnails = document.querySelectorAll(".thumbnail-item");
  const categoryTag = document.querySelector(".product-category-tag");
  const titleText = document.querySelector(".product-title-text");
  const subtitleText = document.querySelector(".product-subtitle-text");
  const currentPriceEl = document.querySelector(".current-price");
  const originalPriceEl = document.querySelector(".original-price");
  const stockValEl = document.querySelector(".stock-value");
  const descContentEl = document.querySelector(".desc-content");
  
  // Breadcrumb elements
  const breadcrumbCat = document.querySelector(".breadcrumbs a:nth-child(3)");
  const breadcrumbProd = document.querySelector(".breadcrumbs a:nth-child(5)");

  // Interactive buttons and inputs
  const qtyMinus = document.getElementById("qty-minus");
  const qtyPlus = document.getElementById("qty-plus");
  const qtyVal = document.getElementById("qty-val");
  const cartBtnAction = document.querySelector(".btn-secondary-action");

  let productObj = null;
  let maxStock = 42;

  // 3. Fetch Product Data from API
  async function fetchProductDetails() {
    try {
      const response = await fetch(`/api/produk/${idKategori}/${kodeProduk}`);
      if (!response.ok) {
        throw new Error("Gagal mengambil detail produk.");
      }
      productObj = await response.json();
      renderProduct(productObj);
    } catch (err) {
      console.error(err);
      titleText.textContent = "Produk Tidak Ditemukan";
      descContentEl.innerHTML = `<p style="color: #DC2626;">Produk dengan kategori '${idKategori}' dan kode '${kodeProduk}' tidak dapat ditemukan di database.</p>`;
    }
  }

  // 4. Render Product Details to DOM
  function renderProduct(prod) {
    const categoryName = prod.kategori?.namaKategori || "Kategori";
    const emoji = getProductEmoji(prod.namaProduk, prod.idKategori);
    
    // Breadcrumbs
    if (breadcrumbCat) {
      breadcrumbCat.textContent = categoryName;
      breadcrumbCat.href = `../dashboard/index.html?categoryId=${prod.idKategori}`;
    }
    if (breadcrumbProd) {
      breadcrumbProd.textContent = prod.namaProduk;
      breadcrumbProd.href = `index.html?idKategori=${prod.idKategori}&kodeProduk=${prod.kodeProduk}`;
    }

    // Tampilkan foto atau emoji di slot utama
    if (mainEmoji) {
      if (prod.urlGambar) {
        // Ganti elemen emoji dengan gambar asli
        mainEmoji.textContent = "";
        mainEmoji.style.cssText = `
          width: 100%; height: 100%;
          background-image: url('${prod.urlGambar}');
          background-size: cover;
          background-position: center;
          border-radius: inherit;
          display: block;
        `;
      } else {
        mainEmoji.textContent = emoji;
        mainEmoji.style.color = "#0F766E";
      }
    }

    // Thumbnail pertama: foto produk (jika ada), sisanya emoji dekoratif
    const thumbEmojis = [emoji, "📦", "🔌", "📋"];
    thumbnails.forEach((thumb, idx) => {
      if (idx === 0 && prod.urlGambar) {
        // Thumbnail pertama = foto asli
        thumb.setAttribute("data-img", prod.urlGambar);
        thumb.removeAttribute("data-emoji");
        const span = thumb.querySelector(".thumb-emoji");
        if (span) {
          span.textContent = "";
          span.style.cssText = `
            width: 100%; height: 100%;
            background-image: url('${prod.urlGambar}');
            background-size: cover;
            background-position: center;
            display: block;
            border-radius: 6px;
          `;
        }
      } else {
        thumb.setAttribute("data-emoji", thumbEmojis[idx]);
        thumb.removeAttribute("data-img");
        const span = thumb.querySelector(".thumb-emoji");
        if (span) {
          span.textContent = thumbEmojis[idx];
          span.style.cssText = "";
          if (thumbEmojis[idx] === emoji) span.style.color = "#0F766E";
          else if (thumbEmojis[idx] === "📦") span.style.color = "#D97706";
          else if (thumbEmojis[idx] === "🔌") span.style.color = "#DC2626";
          else if (thumbEmojis[idx] === "📋") span.style.color = "#1D4ED8";
        }
      }
    });

    // Reset Active Thumbnail
    thumbnails.forEach(t => t.classList.remove("active"));
    if (thumbnails[0]) thumbnails[0].classList.add("active");

    // Text & Info details
    const kondisiText = prod.kondisi ? (prod.kondisi.charAt(0).toUpperCase() + prod.kondisi.slice(1)) : "Baru";
    if (categoryTag) {
      categoryTag.textContent = `${categoryName.toUpperCase()} · ${kondisiText.toUpperCase()}`;
    }
    if (titleText) {
      titleText.textContent = prod.namaProduk;
    }
    if (subtitleText) {
      subtitleText.textContent = `— Kondisi: ${kondisiText}`;
    }

    // Price section (calculates original mockup price with 40% markup)
    const priceNum = Number(prod.harga) || 0;
    if (currentPriceEl) {
      currentPriceEl.textContent = formatRupiah(priceNum);
    }
    if (originalPriceEl) {
      originalPriceEl.textContent = formatRupiah(Math.round(priceNum / 0.6));
    }

    // Stock details
    maxStock = prod.stok || 0;
    if (stockValEl) {
      if (maxStock > 0) {
        stockValEl.textContent = `${maxStock} tersisa`;
        stockValEl.style.color = "#16A34A";
        if (qtyVal) qtyVal.textContent = "1";
      } else {
        stockValEl.textContent = `Habis`;
        stockValEl.style.color = "#DC2626";
        if (qtyVal) qtyVal.textContent = "0";
      }
    }

    // Description text
    if (descContentEl) {
      descContentEl.innerHTML = prod.deskripsi 
        ? `<p>${prod.deskripsi}</p>`
        : `<p>Rasakan kualitas premium dari ${prod.namaProduk}. Produk ini dirancang khusus untuk memenuhi standar kenyamanan, durabilitas, dan estetika yang tinggi untuk menunjang kebutuhan sehari-hari Anda.</p>`;
    }
  }

  // 5. Thumbnails switching logic
  thumbnails.forEach(thumb => {
    thumb.addEventListener("click", () => {
      thumbnails.forEach(t => t.classList.remove("active"));
      thumb.classList.add("active");

      const imgUrl = thumb.getAttribute("data-img");
      const emojiVal = thumb.getAttribute("data-emoji");

      if (mainEmoji) {
        if (imgUrl) {
          // Tampilkan gambar
          mainEmoji.textContent = "";
          mainEmoji.style.cssText = `
            width: 100%; height: 100%;
            background-image: url('${imgUrl}');
            background-size: cover;
            background-position: center;
            border-radius: inherit;
            display: block;
          `;
        } else {
          // Tampilkan emoji
          mainEmoji.style.cssText = "";
          mainEmoji.textContent = emojiVal;
          if (emojiVal === "📦") mainEmoji.style.color = "#D97706";
          else if (emojiVal === "🔌") mainEmoji.style.color = "#DC2626";
          else if (emojiVal === "📋") mainEmoji.style.color = "#1D4ED8";
          else mainEmoji.style.color = "#0F766E";
        }
      }
    });
  });

  // 6. Quantity Adjustment (constrained to stock limits)
  if (qtyMinus && qtyPlus && qtyVal) {
    qtyMinus.addEventListener("click", () => {
      if (maxStock <= 0) return;
      let currentVal = parseInt(qtyVal.textContent, 10) || 1;
      if (currentVal > 1) {
        qtyVal.textContent = currentVal - 1;
      }
    });

    qtyPlus.addEventListener("click", () => {
      if (maxStock <= 0) return;
      let currentVal = parseInt(qtyVal.textContent, 10) || 1;
      if (currentVal < maxStock) {
        qtyVal.textContent = currentVal + 1;
      }
    });
  }

  // 7. Cart Add Action via API
  if (cartBtnAction) {
    cartBtnAction.addEventListener("click", async () => {
      if (!productObj) return;
      if (maxStock <= 0) {
        alert("Maaf, produk ini sedang habis!");
        return;
      }
      if (!user) {
        alert("Silakan masuk (login) terlebih dahulu untuk menambahkan produk ke keranjang!");
        return;
      }

      const currentQty = parseInt(qtyVal.textContent, 10) || 1;

      try {
        cartBtnAction.disabled = true;
        const res = await fetch(`/api/keranjang/${user.idUser}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idKategori: productObj.idKategori,
            kodeProduk: productObj.kodeProduk,
            jumlah: currentQty,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          // Jika stok terlampaui, tampilkan pesan spesifik
          alert(data.error || "Gagal menambahkan ke keranjang.");
          return;
        }

        // Refresh cart count from API
        const cartRes = await fetch(`/api/keranjang/${user.idUser}`);
        if (cartRes.ok) {
          const cartData = await cartRes.json();
          cartCount = (cartData.items || []).reduce((s, i) => s + i.jumlah, 0);
          localStorage.setItem("cartCount", cartCount);
          cartBadge.textContent = cartCount;
        }

        alert(`Sukses menambahkan ${currentQty} unit "${productObj.namaProduk}" ke keranjang!`);
      } catch (err) {
        console.error(err);
        alert("Gagal menambahkan ke keranjang.");
      } finally {
        cartBtnAction.disabled = false;
      }
    });
  }



  // Initialize page load
  fetchProductDetails();
});
