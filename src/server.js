const express = require("express");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Welcome Route
app.get("/", (req, res) => {
  res.json({ message: "Welcome to MyTokoGue API" });
});

// GET all customers (PELANGGAN)
app.get("/api/pelanggan", async (req, res, next) => {
  try {
    const pelanggan = await prisma.pelanggan.findMany();
    res.json(pelanggan);
  } catch (error) {
    next(error);
  }
});

// POST a new customer (PELANGGAN) or multiple customers
app.post("/api/pelanggan", async (req, res, next) => {
  try {
    if (Array.isArray(req.body)) {
      const data = req.body.map(item => {
        if (item.idPelanggan === undefined || item.idPelanggan === null) {
          throw new Error("Each customer in the list must have idPelanggan");
        }
        return {
          idPelanggan: Number(item.idPelanggan),
          namaPelanggan: item.namaPelanggan || null,
          alamatPengiriman: item.alamatPengiriman || null,
          email: item.email || null,
          statusPelanggan: item.statusPelanggan || null,
        };
      });

      const result = await prisma.pelanggan.createMany({ data });
      res.status(201).json({ message: "Successfully inserted bulk customers", count: result.count });
      return;
    }

    const { idPelanggan, namaPelanggan, alamatPengiriman, email, statusPelanggan } = req.body;

    if (idPelanggan === undefined || idPelanggan === null) {
      res.status(400).json({ error: "idPelanggan (ID_PELANGGAN) is required" });
      return;
    }

    const newPelanggan = await prisma.pelanggan.create({
      data: {
        idPelanggan: Number(idPelanggan),
        namaPelanggan,
        alamatPengiriman,
        email,
        statusPelanggan,
      },
    });

    res.status(201).json(newPelanggan);
  } catch (error) {
    next(error);
  }
});

// POST register customer (PELANGGAN) with auto-increment ID
app.post("/api/register", async (req, res, next) => {
  try {
    // 1. Dapatkan idPelanggan berikutnya dengan mencari nilai maksimum saat ini
    const maxPelanggan = await prisma.pelanggan.findFirst({
      orderBy: {
        idPelanggan: "desc",
      },
    });
    const nextId = maxPelanggan ? maxPelanggan.idPelanggan + 1 : 1;

    // A. JIKA REQUEST BERUPA ARRAY (BULK INSERT)
    if (Array.isArray(req.body)) {
      const data = await Promise.all(
        req.body.map(async (item, index) => {
          if (!item.email || !item.password) {
            throw new Error(`Customer at index ${index} must have email and password`);
          }
          const hashedPassword = await bcrypt.hash(item.password, 10);
          return {
            idPelanggan: nextId + index,
            namaPelanggan: item.namaPelanggan || null,
            alamatPengiriman: item.alamatPengiriman || null,
            email: item.email,
            password: hashedPassword,
            statusPelanggan: "Aktif",
          };
        })
      );

      const result = await prisma.pelanggan.createMany({ data });
      res.status(201).json({
        message: "Successfully registered bulk customers",
        count: result.count,
      });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const { namaPelanggan, alamatPengiriman, email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Buat data pelanggan baru dengan password yang telah di-hash
    const newPelanggan = await prisma.pelanggan.create({
      data: {
        idPelanggan: nextId,
        namaPelanggan,
        alamatPengiriman,
        email,
        password: hashedPassword,
        statusPelanggan: "Aktif",
      },
    });

    // Sembunyikan password hash dari response
    const { password: _, ...resultData } = newPelanggan;

    res.status(201).json({
      message: "Registration successful",
      data: resultData,
    });
  } catch (error) {
    next(error);
  }
});

// POST login customer (PELANGGAN)
app.post("/api/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    // 1. Cari pelanggan berdasarkan email
    const pelanggan = await prisma.pelanggan.findFirst({
      where: {
        email: email,
      },
    });

    if (!pelanggan || !pelanggan.password) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // 2. Bandingkan password input dengan password hash di database
    const isPasswordValid = await bcrypt.compare(password, pelanggan.password);

    if (!isPasswordValid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    // 3. Sembunyikan password dari response
    const { password: _, ...resultData } = pelanggan;

    res.json({
      message: "Login successful",
      user: resultData,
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
  console.log(`👉 Test API at http://localhost:${PORT}/api/pelanggan`);
});
