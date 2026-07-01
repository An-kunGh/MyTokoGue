// public/user/pesanan/app.js

document.addEventListener("DOMContentLoaded", () => {
  // 1. Verify User Session
  const savedUser = localStorage.getItem("user");
  if (!savedUser) {
    window.location.href = "/";
    return;
  }

  let user = {};
  try {
    user = JSON.parse(savedUser);
  } catch (error) {
    console.error("Error parsing user data:", error);
    window.location.href = "/";
    return;
  }

  // 2. Helper: Initials generator
  function getInitials(name) {
    if (!name) return "MT";
    const names = name.trim().split(" ");
    let initials = "";
    if (names.length > 0) initials += names[0].charAt(0).toUpperCase();
    if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
    return initials || "MT";
  }

  const initials = getInitials(user.namaUser);

  // 3. Populate Header & Sidebar user badges
  const profileInitials = document.querySelector(".profile-initials");
  const profileBadge = document.querySelector(".profile-badge");
  if (profileInitials) profileInitials.textContent = initials;
  if (profileBadge && user.namaUser) profileBadge.title = user.namaUser;

  const sidebarAvatar = document.querySelector(".sidebar-user-card .avatar-circle");
  const sidebarName = document.querySelector(".sidebar-user-card .user-display-name");
  const sidebarEmail = document.querySelector(".sidebar-user-card .user-display-email");
  if (sidebarAvatar) sidebarAvatar.textContent = initials;
  if (sidebarName) sidebarName.textContent = user.namaUser || "User MyTokoGue";
  if (sidebarEmail) sidebarEmail.textContent = user.email || "-";

  // Redirect to profile page on initials badge click
  if (profileBadge) {
    profileBadge.addEventListener("click", () => {
      window.location.href = "/user/profile/index.html";
    });
  }

  // 4. Formatting Helpers
  function formatRupiah(number) {
    if (number === null || number === undefined) return "Rp 0";
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(number);
  }

  function formatDate(dateString) {
    if (!dateString) return "-";
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
  }

  // Product Emoji mapping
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

  // 5. Fetch and Render Orders
  const ordersContainer = document.getElementById("orders-container");
  const loadingState = document.getElementById("loading-state");

  async function loadOrders() {
    try {
      // Clear previous cards and empty states, show loader
      ordersContainer.querySelectorAll(".order-card, .empty-state").forEach(el => el.remove());
      if (loadingState) loadingState.style.display = "flex";

      const response = await fetch(`/api/pesanan/${user.idUser}`);
      if (!response.ok) {
        throw new Error("Gagal mengambil data pesanan.");
      }
      
      const orders = await response.json();
      
      // Hide loader
      if (loadingState) loadingState.style.display = "none";

      if (orders.length === 0) {
        renderEmptyState();
        return;
      }

      // Sort orders descending by date
      orders.sort((a, b) => new Date(b.tanggalPesanan) - new Date(a.tanggalPesanan));

      orders.forEach(order => {
        const card = document.createElement("div");
        card.className = "order-card";
        
        // Badges mapping
        const payStatus = order.statusPembayaran || "Belum Bayar";

        let payBadgeClass = "badge-unpaid";
        if (payStatus === "Lunas") {
          payBadgeClass = "badge-paid";
        } else if (payStatus === "Checking") {
          payBadgeClass = "badge-checking";
        }
        
        let displayPayStatus = payStatus;
        
        const procStatus = order.statusPesanan || "Diproses";
        let procBadgeClass = "badge-processed";
        if (procStatus === "Dikirim") procBadgeClass = "badge-sent";
        if (procStatus === "Sampai" || procStatus === "Selesai") procBadgeClass = "badge-completed";

        // Calculate Subtotal
        const subtotal = order.detailPesanan.reduce((sum, det) => sum + (Number(det.hargaPerProduk) * det.jumlah), 0);

        // Render Item rows HTML
        let itemsHtml = "";
        order.detailPesanan.forEach(det => {
          const prodName = det.produk?.namaProduk || "Produk";
          const emoji = getProductEmoji(prodName, det.idKategori);
          const bgColor = getCategoryColor(det.idKategori);
          
          itemsHtml += `
            <div class="order-item-row">
              <div class="order-item-details">
                <div class="item-emoji-box" style="background-color: ${det.produk?.urlGambar ? '#fff' : bgColor}; overflow: hidden;">
                  ${det.produk?.urlGambar
                    ? `<img src="${det.produk.urlGambar}" alt="${prodName}" style="width:100%;height:100%;object-fit:cover;">`
                    : `<span>${emoji}</span>`
                  }
                </div>
                <div class="item-text-info">
                  <h4 class="item-title">${prodName}</h4>
                  <span class="item-qty-price">${det.jumlah} barang x ${formatRupiah(det.hargaPerProduk)}</span>
                </div>
              </div>
              <div class="item-total-price">
                ${formatRupiah(Number(det.hargaPerProduk) * det.jumlah)}
              </div>
            </div>
          `;
        });

        card.innerHTML = `
          <div class="order-card-header">
            <div class="order-meta-info">
              <span class="order-id">No. Pesanan: ${order.idPesanan}</span>
              <span class="order-date">${formatDate(order.tanggalPesanan)}</span>
            </div>
            <div class="order-status-badges">
              <span class="badge ${procBadgeClass}">${procStatus}</span>
              <span class="badge ${payBadgeClass}">${displayPayStatus}</span>
            </div>
          </div>
          <div class="order-items-list">
            ${itemsHtml}
          </div>
          <div class="order-card-footer">
            <div class="order-price-breakdown">
              <span>Subtotal: ${formatRupiah(subtotal)}</span>
              <span>Ongkos Kirim: ${formatRupiah(order.ongkir)}</span>
            </div>
            <div class="order-total-block">
              <span class="total-label">Total Belanja</span>
              <span class="total-amount">${formatRupiah(order.totalHarga)}</span>
            </div>
          </div>
        `;

        // Card click logic based on status
        if (payStatus === "Checking") {
          card.style.opacity = "0.85";
          card.style.cursor = "not-allowed";
          card.title = "Pembayaran sedang diverifikasi oleh admin.";
        } else {
          card.style.cursor = "pointer";
          card.style.transition = "transform 0.2s ease, box-shadow 0.2s ease";
          card.addEventListener("mouseenter", () => {
            card.style.transform = "translateY(-2px)";
            card.style.boxShadow = "0 4px 12px rgba(0,0,0,0.08)";
          });
          card.addEventListener("mouseleave", () => {
            card.style.transform = "translateY(0)";
            card.style.boxShadow = "";
          });
          card.addEventListener("click", async () => {
            if (payStatus === "Lunas") {
              window.location.href = `../selesai-pembayaran/index.html?idUser=${order.idUser}&idPesanan=${order.idPesanan}`;
            } else {
              // Disable clicking temporarily to prevent double clicks and show loading state
              card.style.pointerEvents = "none";
              card.style.opacity = "0.7";
              try {
                const response = await fetch(`/api/pesanan/check-deadline/${order.idUser}/${order.idPesanan}`, {
                  method: "POST"
                });
                
                if (response.status === 404) {
                  showCustomModal({
                    title: "Pesanan Batal",
                    message: "Pesanan tidak ditemukan atau telah dibatalkan.",
                    icon: "⚠️",
                    buttonText: "Tutup",
                    callback: async () => {
                      await loadOrders();
                    }
                  });
                  return;
                }

                if (!response.ok) {
                  throw new Error("Gagal memverifikasi status pesanan.");
                }

                const result = await response.json();
                if (result.expired) {
                  showCustomModal({
                    title: "Batas Waktu Habis",
                    message: "Batas waktu pembayaran untuk pesanan ini telah habis. Pesanan telah dibatalkan secara otomatis.",
                    icon: "⏳",
                    buttonText: "Saya Mengerti",
                    callback: async () => {
                      await loadOrders();
                    }
                  });
                  return;
                }

                // If not expired, proceed to payment page
                window.location.href = `../pembayaran/index.html?idPesanan=${order.idPesanan}`;
              } catch (err) {
                console.error("Error checking deadline:", err);
                showCustomModal({
                  title: "Gagal Koneksi",
                  message: "Terjadi kesalahan koneksi saat memverifikasi pesanan. Silakan coba lagi.",
                  icon: "⚠️",
                  buttonText: "Tutup",
                  callback: () => {
                    card.style.pointerEvents = "auto";
                    card.style.opacity = "1";
                  }
                });
              }
            }
          });
        }

        ordersContainer.appendChild(card);
      });

    } catch (err) {
      console.error(err);
      if (loadingState) loadingState.style.display = "none";
      ordersContainer.innerHTML = `
        <div class="empty-state" style="border-color: #FCA5A5;">
          <span class="empty-state-icon">⚠️</span>
          <h3 class="empty-state-title" style="color: #DC2626;">Gagal memuat pesanan</h3>
          <p class="empty-state-desc">Terjadi kendala saat menghubungi server. Silakan muat ulang halaman ini.</p>
          <button onclick="window.location.reload();" class="btn-shopping">Muat Ulang</button>
        </div>
      `;
    }
  }

  function renderEmptyState() {
    ordersContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">🛍️</span>
        <h3 class="empty-state-title">Belum ada pesanan</h3>
        <p class="empty-state-desc">Anda belum melakukan transaksi apa pun. Jelajahi produk kami dan mulailah berbelanja!</p>
        <a href="../dashboard/index.html" class="btn-shopping">Mulai Belanja</a>
      </div>
    `;
  }

  // 6. Handle Logout
  const logoutBtn = document.getElementById("btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("user");
      window.location.href = "/";
    });
  }

  // 7. Handle Time Simulation (Skip 1 Day)
  const simulateTimeBtn = document.getElementById("btn-simulate-time");
  if (simulateTimeBtn) {
    simulateTimeBtn.addEventListener("click", async () => {
      simulateTimeBtn.disabled = true;
      simulateTimeBtn.textContent = "⏳ Memproses...";

      try {
        const response = await fetch(`/api/pesanan/simulate-skip-day/${user.idUser}`, {
          method: "POST"
        });

        if (!response.ok) {
          throw new Error("Gagal mempercepat waktu.");
        }

        // Reload orders
        await loadOrders();
      } catch (err) {
        console.error(err);
        alert(err.message || "Gagal memproses simulasi waktu.");
      } finally {
        simulateTimeBtn.disabled = false;
        simulateTimeBtn.textContent = "⏳ Skip 1 Hari";
      }
    });
  }

  // Initial load
  loadOrders();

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

  // Helper: Beautiful Custom Modal Alert
  function showCustomModal({ title, message, icon, buttonText, callback }) {
    let existingModal = document.getElementById("custom-modal-alert");
    if (existingModal) existingModal.remove();

    const modalOverlay = document.createElement("div");
    modalOverlay.id = "custom-modal-alert";
    modalOverlay.className = "custom-modal-overlay";

    modalOverlay.innerHTML = `
      <div class="custom-modal-content">
        <div class="custom-modal-icon-wrapper" style="background: ${icon === '⚠️' ? 'linear-gradient(135deg, #FEF3C7 0%, #FCD34D 100%)' : 'linear-gradient(135deg, #FEE2E2 0%, #FCA5A5 100%)'};">
          <span class="custom-modal-icon">${icon || '⏳'}</span>
        </div>
        <h3 class="custom-modal-title">${title || 'Pemberitahuan'}</h3>
        <p class="custom-modal-message">${message}</p>
        <button class="custom-modal-btn" style="background: ${icon === '⚠️' ? 'linear-gradient(135deg, #D97706 0%, #B45309 100%)' : 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'}; box-shadow: 0 4px 6px -1px ${icon === '⚠️' ? 'rgba(217, 119, 6, 0.2)' : 'rgba(239, 68, 68, 0.2)'};">${buttonText || 'Saya Mengerti'}</button>
      </div>
    `;

    document.body.appendChild(modalOverlay);

    // Force reflow and add active class for CSS transition
    modalOverlay.offsetHeight;
    modalOverlay.classList.add("active");

    const closeBtn = modalOverlay.querySelector(".custom-modal-btn");
    closeBtn.addEventListener("click", () => {
      modalOverlay.classList.remove("active");
      setTimeout(() => {
        modalOverlay.remove();
        if (callback) callback();
      }, 300);
    });
  }

  initCartBadge();
});
