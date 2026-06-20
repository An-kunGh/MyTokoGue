const express = require("express");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON, bypassing GET/HEAD requests to avoid empty-body parsing errors
app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    return next();
  }
  express.json()(req, res, next);
});

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, "../public")));

// Helper function to generate auto-increment String IDs (e.g., P0001, P0002)
function generateNextId(lastId, prefix = "P", length = 4) {
  if (!lastId) {
    return prefix + "1".padStart(length, "0");
  }
  const numericPart = lastId.substring(prefix.length);
  const nextNum = parseInt(numericPart, 10) + 1;
  return prefix + String(nextNum).padStart(length, "0");
}

// Welcome Route (Serves the Login Page HTML)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/auth/index.html"));
});

// GET all users (USERS)
app.get("/api/users", async (req, res, next) => {
  try {
    const users = await prisma.user.findMany();
    res.json(users);
  } catch (error) {
    next(error);
  }
});

// POST register user (User) with auto-increment ID
app.post("/api/register", async (req, res, next) => {
  try {
    // Helper function to get next ID for a prefix
    const getNextUserId = async (prefix) => {
      const maxUser = await prisma.user.findFirst({
        where: {
          idUser: {
            startsWith: prefix,
          },
        },
        orderBy: {
          idUser: "desc",
        },
      });
      const lastId = maxUser ? maxUser.idUser : null;
      return generateNextId(lastId, prefix, 4);
    };

    // A. JIKA REQUEST BERUPA ARRAY (BULK INSERT)
    if (Array.isArray(req.body)) {
      const prefixCounters = {};
      const data = [];

      for (let index = 0; index < req.body.length; index++) {
        const item = req.body[index];
        if (!item.email || !item.password) {
          res.status(400).json({ error: `User at index ${index} must have email and password` });
          return;
        }
        const role = item.role === "penjual" ? "penjual" : "pelanggan";
        const prefix = role === "penjual" ? "S" : "P"; // S untuk Seller/Penjual, P untuk Pelanggan

        if (prefixCounters[prefix] === undefined) {
          const maxUser = await prisma.user.findFirst({
            where: { idUser: { startsWith: prefix } },
            orderBy: { idUser: "desc" },
          });
          prefixCounters[prefix] = maxUser ? maxUser.idUser : null;
        }

        prefixCounters[prefix] = generateNextId(prefixCounters[prefix], prefix, 4);
        const nextId = prefixCounters[prefix];
        const hashedPassword = await bcrypt.hash(item.password, 10);

        data.push({
          idUser: nextId,
          namaUser: item.namaUser || null,
          alamatPengiriman: item.alamatPengiriman || null,
          email: item.email,
          password: hashedPassword,
          statusUser: "Aktif",
          role: role,
        });
      }

      const result = await prisma.user.createMany({ data });
      res.status(201).json({
        message: "Successfully registered bulk customers",
        count: result.count,
      });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const { namaUser, alamatPengiriman, email, password, role } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const finalRole = role === "penjual" ? "penjual" : "pelanggan";
    const prefix = finalRole === "penjual" ? "S" : "P";

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const nextId = await getNextUserId(prefix);

    // Buat data user baru dengan password yang telah di-hash
    const newUser = await prisma.user.create({
      data: {
        idUser: nextId,
        namaUser,
        alamatPengiriman,
        email,
        password: hashedPassword,
        statusUser: "Aktif",
        role: finalRole,
      },
    });

    // Sembunyikan password hash dari response
    const { password: _, ...resultData } = newUser;

    res.status(201).json({
      message: "Registration successful",
      data: resultData,
    });
  } catch (error) {
    next(error);
  }
});

// POST login user (User)
app.post("/api/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    // 1. Cari user berdasarkan email
    const user = await prisma.user.findFirst({
      where: {
        email: email,
      },
    });

    if (!user || !user.password) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // 2. Bandingkan password input dengan password hash di database
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // 3. Sembunyikan password dari response
    const { password: _, ...resultData } = user;

    res.json({
      message: "Login successful",
      user: resultData,
    });
  } catch (error) {
    next(error);
  }
});

// GET all categories (KATEGORI)
app.get("/api/kategori", async (req, res, next) => {
  try {
    const kategori = await prisma.kategori.findMany();
    res.json(kategori);
  } catch (error) {
    next(error);
  }
});

// POST a new category or multiple categories (KATEGORI)
app.post("/api/kategori", async (req, res, next) => {
  try {
    // Cari idKategori maksimum saat ini untuk penomoran otomatis jika tidak diisi
    const maxKategori = await prisma.kategori.findFirst({
      orderBy: {
        idKategori: "desc",
      },
    });
    const lastId = maxKategori ? maxKategori.idKategori : null;

    // A. JIKA REQUEST BERUPA ARRAY (BULK INSERT)
    if (Array.isArray(req.body)) {
      let currentLastId = lastId;
      const data = req.body.map((item, index) => {
        let finalId;
        if (item.idKategori !== undefined && item.idKategori !== null) {
          finalId = String(item.idKategori);
        } else {
          currentLastId = generateNextId(currentLastId, "K", 4);
          finalId = currentLastId;
        }
        return {
          idKategori: finalId,
          namaKategori: item.namaKategori || null,
        };
      });

      const result = await prisma.kategori.createMany({ data });
      res.status(201).json({ message: "Successfully inserted bulk categories", count: result.count });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const { idKategori, namaKategori } = req.body;
    const finalId = idKategori !== undefined && idKategori !== null 
      ? String(idKategori) 
      : generateNextId(lastId, "K", 4);

    const newKategori = await prisma.kategori.create({
      data: {
        idKategori: finalId,
        namaKategori: namaKategori || null,
      },
    });

    res.status(201).json(newKategori);
  } catch (error) {
    next(error);
  }
});

// GET all products (PRODUK)
app.get("/api/produk", async (req, res, next) => {
  try {
    const produk = await prisma.produk.findMany({
      include: {
        kategori: true,
      },
    });
    res.json(produk);
  } catch (error) {
    next(error);
  }
});

// POST a new product or multiple products (PRODUK)
app.post("/api/produk", async (req, res, next) => {
  try {
    // Helper function to verify category existence
    const categoryExists = async (idKategori) => {
      const cat = await prisma.kategori.findUnique({
        where: { idKategori },
      });
      return !!cat;
    };

    // Cari kodeProduk maksimum saat ini untuk penomoran otomatis yang berawalan "P"
    const maxProduk = await prisma.produk.findFirst({
      where: {
        kodeProduk: {
          startsWith: "P",
        },
      },
      orderBy: {
        kodeProduk: "desc",
      },
    });
    const lastId = maxProduk ? maxProduk.kodeProduk : null;

    // A. JIKA REQUEST BERUPA ARRAY (BULK INSERT)
    if (Array.isArray(req.body)) {
      let currentLastId = lastId;
      const data = [];

      for (let index = 0; index < req.body.length; index++) {
        const item = req.body[index];
        const { idKategori, kodeProduk, namaProduk, harga, stok, statusStok, kondisi } = item;

        if (!idKategori) {
          res.status(400).json({ error: `idKategori is required for item at index ${index}` });
          return;
        }

        const hasCat = await categoryExists(idKategori);
        if (!hasCat) {
          res.status(400).json({ error: `Category with ID '${idKategori}' does not exist (item at index ${index})` });
          return;
        }

        if (kondisi && kondisi !== "baru" && kondisi !== "bekas") {
          res.status(400).json({ error: `Kondisi must be 'baru' or 'bekas' (item at index ${index})` });
          return;
        }

        let finalKode;
        if (kodeProduk !== undefined && kodeProduk !== null) {
          finalKode = String(kodeProduk);
        } else {
          currentLastId = generateNextId(currentLastId, "P", 4);
          finalKode = currentLastId;
        }

        const finalStok = stok !== undefined && stok !== null ? Number(stok) : 0;
        const finalStatus = statusStok || (finalStok > 0 ? "Tersedia" : "Habis");

        data.push({
          idKategori,
          kodeProduk: finalKode,
          namaProduk: namaProduk || null,
          harga: harga !== undefined && harga !== null ? Number(harga) : null,
          stok: finalStok,
          statusStok: finalStatus,
          kondisi: kondisi || null,
        });
      }

      const result = await prisma.produk.createMany({ data });
      res.status(201).json({ message: "Successfully inserted bulk products", count: result.count });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const { idKategori, kodeProduk, namaProduk, harga, stok, statusStok, kondisi } = req.body;

    if (!idKategori) {
      res.status(400).json({ error: "idKategori is required" });
      return;
    }

    const hasCat = await categoryExists(idKategori);
    if (!hasCat) {
      res.status(400).json({ error: `Category with ID '${idKategori}' does not exist` });
      return;
    }

    if (kondisi && kondisi !== "baru" && kondisi !== "bekas") {
      res.status(400).json({ error: "Kondisi must be 'baru' or 'bekas'" });
      return;
    }

    const finalKode = kodeProduk !== undefined && kodeProduk !== null 
      ? String(kodeProduk) 
      : generateNextId(lastId, "P", 4);

    const finalStok = stok !== undefined && stok !== null ? Number(stok) : 0;
    const finalStatus = statusStok || (finalStok > 0 ? "Tersedia" : "Habis");

    const newProduk = await prisma.produk.create({
      data: {
        idKategori,
        kodeProduk: finalKode,
        namaProduk: namaProduk || null,
        harga: harga !== undefined && harga !== null ? Number(harga) : null,
        stok: finalStok,
        statusStok: finalStatus,
        kondisi: kondisi || null,
      },
    });

  } catch (error) {
    next(error);
  }
});

// GET orders for a specific user (PESANAN)
app.get("/api/pesanan/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;

    const userExists = await prisma.user.findUnique({
      where: { idUser },
    });
    if (!userExists) {
      res.status(404).json({ error: `User with ID '${idUser}' not found` });
      return;
    }

    const pesanan = await prisma.pesanan.findMany({
      where: { idUser },
      include: {
        detailPesanan: {
          include: {
            produk: true,
          },
        },
      },
    });
    res.json(pesanan);
  } catch (error) {
    next(error);
  }
});

// POST a new order/cart (PESANAN & DETAIL_PESANAN)
app.post("/api/pesanan", async (req, res, next) => {
  try {
    const { idUser, idDiskon, ongkir, items } = req.body;

    if (!idUser) {
      res.status(400).json({ error: "idUser is required" });
      return;
    }

    const userExists = await prisma.user.findUnique({
      where: { idUser },
    });
    if (!userExists) {
      res.status(404).json({ error: `User with ID '${idUser}' not found` });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: "items must be a non-empty array" });
      return;
    }

    let calculatedTotal = 0;
    const detailsToCreate = [];
    let currentDetailId = null;

    // Validate products and check stock
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const { idKategori, kodeProduk, jumlah } = item;

      if (!idKategori || !kodeProduk || !jumlah || jumlah <= 0) {
        res.status(400).json({ 
          error: `Each item must have idKategori, kodeProduk, and a positive jumlah (item at index ${i})` 
        });
        return;
      }

      const product = await prisma.produk.findUnique({
        where: {
          idKategori_kodeProduk: { idKategori, kodeProduk }
        }
      });

      if (!product) {
        res.status(404).json({ 
          error: `Product with idKategori '${idKategori}' and kodeProduk '${kodeProduk}' not found (item at index ${i})` 
        });
        return;
      }

      if (product.stok < jumlah) {
        res.status(400).json({
          error: `Insufficient stock for product '${product.namaProduk}'. Available: ${product.stok}, Requested: ${jumlah} (item at index ${i})`
        });
        return;
      }

      const itemTotal = Number(product.harga) * jumlah;
      calculatedTotal += itemTotal;

      currentDetailId = generateNextId(currentDetailId, "DET", 4);

      detailsToCreate.push({
        idUser,
        idKategori,
        kodeProduk,
        idDetail: currentDetailId,
        jumlah: Number(jumlah),
        hargaPerProduk: product.harga
      });
    }

    // Generate next idPesanan for this specific user
    const maxPesanan = await prisma.pesanan.findFirst({
      where: { idUser },
      orderBy: { idPesanan: "desc" },
    });
    const lastId = maxPesanan ? maxPesanan.idPesanan : null;
    const nextIdPesanan = generateNextId(lastId, "PSN", 4);

    const finalTotal = calculatedTotal;
    const finalOngkir = ongkir !== undefined && ongkir !== null ? Number(ongkir) : 0;

    // Run inside database transaction to ensure atomicity
    await prisma.$transaction([
      // 1. Create the Pesanan record
      prisma.pesanan.create({
        data: {
          idUser,
          idPesanan: nextIdPesanan,
          idDiskon: idDiskon || null,
          totalHarga: finalTotal,
          ongkir: finalOngkir,
          statusPesanan: "Diproses",
          statusPembayaran: "Belum Bayar",
          tanggalPesanan: new Date()
        }
      }),
      // 2. Create the associated DetailPesanan records
      prisma.detailPesanan.createMany({
        data: detailsToCreate.map(d => ({ ...d, idPesanan: nextIdPesanan }))
      }),
      // 3. Update the stock for each product
      ...items.map(item => prisma.produk.update({
        where: {
          idKategori_kodeProduk: { idKategori: item.idKategori, kodeProduk: item.kodeProduk }
        },
        data: {
          stok: {
            decrement: Number(item.jumlah)
          }
        }
      }))
    ]);

    // Post-transaction check: clamp stock at 0 and update statusStok if depleted
    await prisma.produk.updateMany({
      where: {
        stok: {
          lte: 0
        }
      },
      data: {
        stok: 0,
        statusStok: "Habis"
      }
    });

    // Query the full order with details to return to the client
    const fullOrder = await prisma.pesanan.findUnique({
      where: {
        idUser_idPesanan: { idUser, idPesanan: nextIdPesanan }
      },
      include: {
        detailPesanan: {
          include: {
            produk: true
          }
        }
      }
    });

    res.status(201).json({
      message: "Order successfully created",
      data: fullOrder
    });
  } catch (error) {
    next(error);
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("API Error: ", err);
  res.status(500).json({
    error: "Internal Server Error",
    message: err.message || String(err),
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`👉 Test API at http://localhost:${PORT}/api/users`);
});
