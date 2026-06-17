const express = require("express");
const { PrismaClient } = require("@prisma/client");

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
