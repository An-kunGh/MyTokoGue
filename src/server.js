require("dotenv").config();
const express = require("express");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const path = require("path");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const fs = require("fs");
const multer = require("multer");

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// In-memory stores for OTP and Reset Tokens
const otpStore = new Map(); // Key: email, Value: { otp, expiresAt }
const resetTokenStore = new Map(); // Key: email, Value: { resetToken, expiresAt }
const phoneOtpStore = new Map(); // Key: idUser, Value: { newPhone, otp, expiresAt }

// Nodemailer transporter configuration
let mailTransporter;
const isMailConfigured = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

if (isMailConfigured) {
  mailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_PORT === "465",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// Helper to generate a 6-digit OTP code
function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Helper to generate a secure random hex token
function generateResetToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Helper to send OTP email or fallback to console logs
async function sendOtpEmail(email, otp) {
  // Selalu cetak OTP ke konsol server untuk mempermudah development/debugging
  console.log(`\n==================================================`);
  console.log(`[DEBUG/OTP] KODE OTP UNTUK ${email}: ${otp}`);
  console.log(`==================================================\n`);

  const mailOptions = {
    from: process.env.SMTP_FROM || `"MyTokoGue" <no-reply@mytokogue.com>`,
    to: email,
    subject: "OTP Verifikasi Ganti Password - MyTokoGue",
    text: `Kode OTP Anda untuk reset password adalah: ${otp}. Kode ini berlaku selama 5 menit.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #4A90E2; text-align: center;">Reset Password MyTokoGue</h2>
        <p>Halo,</p>
        <p>Anda menerima email ini karena ada permintaan untuk mereset password akun Anda di MyTokoGue.</p>
        <p>Berikut adalah kode verifikasi OTP Anda:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; background-color: #f5f5f5; padding: 10px 20px; border-radius: 4px; border: 1px dashed #4A90E2; color: #333;">${otp}</span>
        </div>
        <p style="color: #666; font-size: 14px;">Kode ini hanya berlaku selama <strong>5 menit</strong>. Jangan bagikan kode ini kepada siapa pun.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 12px; color: #999; text-align: center;">Email ini dikirim secara otomatis oleh sistem MyTokoGue. Mohon tidak membalas email ini.</p>
      </div>
    `,
  };

  if (isMailConfigured && mailTransporter) {
    try {
      await mailTransporter.sendMail(mailOptions);
      console.log(`[Email] OTP sent successfully to ${email}`);
    } catch (err) {
      console.error(`[Email] Failed to send email to ${email}:`, err);
    }
  }
}

// Helper to send OTP to a phone number (supports Fonnte WhatsApp, Twilio SMS, or falls back to server console)
async function sendOtpPhone(phone, otp) {
  const messageText = `Kode OTP Anda untuk verifikasi nomor baru di MyTokoGue adalah: ${otp}. Kode ini berlaku selama 5 menit. Jangan bagikan kode ini kepada siapapun.`;

  // Always log to console for debugging/development
  console.log(`\n==================================================`);
  console.log(`[DEBUG/PHONE_OTP] KODE OTP UNTUK NOMOR ${phone}: ${otp}`);
  console.log(`==================================================\n`);

  // 1. Try Fonnte (WhatsApp API) if configured
  if (process.env.FONNTE_TOKEN) {
    try {
      const response = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: process.env.FONNTE_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target: phone,
          message: messageText,
        }),
      });
      const data = await response.json();
      if (response.ok && data.status) {
        console.log(`[Fonnte] OTP successfully sent to WhatsApp ${phone}`);
        return;
      } else {
        console.error(`[Fonnte] API returned error:`, data);
      }
    } catch (err) {
      console.error(`[Fonnte] Request failed:`, err);
    }
  }

  // 2. Try Twilio (SMS API) if configured
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    try {
      const basicAuth = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
      ).toString("base64");
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`;

      const params = new URLSearchParams();
      params.append("To", phone);
      params.append("From", process.env.TWILIO_PHONE_NUMBER);
      params.append("Body", messageText);

      const response = await fetch(twilioUrl, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
      });
      const data = await response.json();
      if (response.ok) {
        console.log(`[Twilio] OTP successfully sent as SMS to ${phone}`);
        return;
      } else {
        console.error(`[Twilio] API returned error:`, data);
      }
    } catch (err) {
      console.error(`[Twilio] Request failed:`, err);
    }
  }
}

app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    return next();
  }
  express.json({ limit: "10mb" })(req, res, next);
});

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, "../public")));

// ─── Upload Foto Produk ───────────────────────────────────────────────────────
const produkUploadDir = path.join(__dirname, "../public/assets/produk");
if (!fs.existsSync(produkUploadDir)) fs.mkdirSync(produkUploadDir, { recursive: true });

const produkStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, produkUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `produk_${Date.now()}${ext}`;
    cb(null, unique);
  },
});

const produkUpload = multer({
  storage: produkStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // max 5MB
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Hanya file gambar (jpg, png, webp, gif) yang diizinkan"));
    }
  },
});

// POST /api/upload/produk — upload foto produk, return URL
app.post("/api/upload/produk", produkUpload.single("foto"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Tidak ada file yang diunggah" });
  }
  const url = `/assets/produk/${req.file.filename}`;
  res.json({ url });
});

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
  res.sendFile(
    path.join(__dirname, "../public/auth/login-register/index.html"),
  );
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

// GET all customers for Admin (with order count and stats summary)
app.get("/api/admin/customers", async (req, res, next) => {
  try {
    const customers = await prisma.user.findMany({
      where: {
        role: "pelanggan",
      },
      include: {
        _count: {
          select: { pesanan: true },
        },
      },
    });

    // Map response to match expected frontend count property
    const mappedCustomers = customers.map((c) => {
      const { _count, password, ...userWithoutPassword } = c;
      return {
        ...userWithoutPassword,
        count: _count ? _count.pesanan : 0,
      };
    });

    // Calculate customer stats
    const total = mappedCustomers.length;
    const active = mappedCustomers.filter(
      (c) => c.statusUser === "Aktif",
    ).length;
    const inactive = mappedCustomers.filter(
      (c) => c.statusUser === "Nonaktif",
    ).length;

    // Calculate orders this month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const ordersThisMonth = await prisma.pesanan.count({
      where: {
        tanggalPesanan: {
          gte: startOfMonth,
        },
      },
    });

    res.json({
      customers: mappedCustomers,
      stats: {
        total,
        active,
        inactive,
        ordersThisMonth,
      },
    });
  } catch (error) {
    next(error);
  }
});

// PUT update customer info for Admin
app.put("/api/admin/customers/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const { namaUser, email, alamatPengiriman, statusUser } = req.body;

    const updated = await prisma.user.update({
      where: { idUser },
      data: {
        namaUser,
        email,
        alamatPengiriman,
        statusUser,
      },
    });

    const { password, ...resultData } = updated;
    res.json(resultData);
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
          res.status(400).json({
            error: `User at index ${index} must have email and password`,
          });
          return;
        }
        const role = item.role === "admin" ? "admin" : "pelanggan";
        const prefix = role === "admin" ? "A" : "P"; // A untuk Admin, P untuk Pelanggan

        if (prefixCounters[prefix] === undefined) {
          const maxUser = await prisma.user.findFirst({
            where: { idUser: { startsWith: prefix } },
            orderBy: { idUser: "desc" },
          });
          prefixCounters[prefix] = maxUser ? maxUser.idUser : null;
        }

        prefixCounters[prefix] = generateNextId(
          prefixCounters[prefix],
          prefix,
          4,
        );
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
    const { namaUser, alamatPengiriman, email, password, role, noTelepon } =
      req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const finalRole = role === "admin" ? "admin" : "pelanggan";
    const prefix = finalRole === "admin" ? "A" : "P";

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
        noTelepon,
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

// POST verify email and send OTP
app.post(
  "/api/forgot-password/verify-email/:idUser",
  async (req, res, next) => {
    try {
      const { idUser } = req.params;
      const { email } = req.body;

      if (!idUser || !email) {
        res.status(400).json({ error: "idUser dan Email wajib diisi" });
        return;
      }

      // Cari user berdasarkan idUser dan email
      const user = await prisma.user.findFirst({
        where: {
          idUser: idUser,
          email: email,
        },
      });

      if (!user) {
        res.status(404).json({
          error: "User dengan email tersebut tidak ditemukan atau tidak cocok",
        });
        return;
      }

      // Generate OTP (6 digit)
      const otp = generateOtp();
      const expiresAt = Date.now() + 5 * 60 * 1000; // 5 menit

      // Simpan di otpStore beserta idUser untuk validasi tambahan
      otpStore.set(email, { otp, idUser, expiresAt });

      // Kirim email
      await sendOtpEmail(email, otp);

      res.json({
        message: "OTP berhasil dikirim ke email Anda.",
        email: email,
        idUser: idUser,
        // Jika environment dev (SMTP tidak diset), sertakan devOtp di response untuk testing
        ...(!isMailConfigured ? { devOtp: otp } : {}),
      });
    } catch (error) {
      next(error);
    }
  },
);

// POST verify OTP
app.post("/api/forgot-password/verify-otp/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const { email, otp } = req.body;

    if (!idUser || !email || !otp) {
      res.status(400).json({ error: "idUser, Email, dan OTP wajib diisi" });
      return;
    }

    // Cari OTP yang disimpan
    const savedOtpData = otpStore.get(email);

    if (!savedOtpData) {
      res.status(400).json({ error: "OTP kedaluwarsa atau tidak valid" });
      return;
    }

    // Periksa apakah sudah kedaluwarsa
    if (Date.now() > savedOtpData.expiresAt) {
      otpStore.delete(email);
      res.status(400).json({ error: "OTP telah kedaluwarsa" });
      return;
    }

    // Validasi apakah idUser cocok dengan yang me-request OTP
    if (savedOtpData.idUser !== idUser) {
      res.status(400).json({ error: "User tidak cocok dengan penerima OTP" });
      return;
    }

    // Periksa kecocokan OTP
    if (savedOtpData.otp !== otp.toString().trim()) {
      res.status(400).json({ error: "OTP tidak valid atau salah" });
      return;
    }

    // OTP valid! Hapus OTP dari store agar tidak bisa digunakan lagi
    otpStore.delete(email);

    // Generate token reset sementara (berlaku 10 menit)
    const resetToken = generateResetToken();
    const tokenExpiresAt = Date.now() + 10 * 60 * 1000; // 10 menit
    resetTokenStore.set(email, {
      resetToken,
      idUser,
      expiresAt: tokenExpiresAt,
    });

    res.json({
      message: "OTP berhasil diverifikasi.",
      email: email,
      idUser: idUser,
      resetToken: resetToken,
    });
  } catch (error) {
    next(error);
  }
});

// POST reset password
app.post("/api/forgot-password/reset/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const { email, resetToken, newPassword } = req.body;

    if (!idUser || !email || !resetToken || !newPassword) {
      res.status(400).json({
        error: "idUser, email, resetToken, dan newPassword wajib diisi",
      });
      return;
    }

    // Cari token reset yang disimpan
    const savedTokenData = resetTokenStore.get(email);

    if (!savedTokenData) {
      res
        .status(400)
        .json({ error: "Token reset kedaluwarsa atau tidak valid" });
      return;
    }

    // Periksa apakah sudah kedaluwarsa
    if (Date.now() > savedTokenData.expiresAt) {
      resetTokenStore.delete(email);
      res.status(400).json({ error: "Token reset telah kedaluwarsa" });
      return;
    }

    // Validasi apakah idUser cocok
    if (savedTokenData.idUser !== idUser) {
      res.status(400).json({ error: "User tidak cocok" });
      return;
    }

    // Validasi kecocokan token reset
    if (savedTokenData.resetToken !== resetToken) {
      res.status(400).json({ error: "Token reset tidak valid" });
      return;
    }

    // Hash password baru
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password di database
    await prisma.user.update({
      where: {
        idUser: idUser,
      },
      data: {
        password: hashedPassword,
      },
    });

    // Hapus token reset dari store
    resetTokenStore.delete(email);

    res.json({
      message: "Password berhasil diperbarui.",
      email: email,
      idUser: idUser,
    });
  } catch (error) {
    next(error);
  }
});

// GET single user profile details (USER)
app.get("/api/users/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const user = await prisma.user.findUnique({
      where: { idUser },
    });
    if (!user) {
      return res.status(404).json({ error: "User tidak ditemukan" });
    }
    const { password, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    next(error);
  }
});

// PUT update user profile details
app.put("/api/users/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const { namaUser, noTelepon, isDiskon } = req.body;

    const updateData = {};
    if (namaUser !== undefined) updateData.namaUser = namaUser;
    if (noTelepon !== undefined) updateData.noTelepon = noTelepon;
    if (isDiskon !== undefined) updateData.isDiskon = isDiskon;

    const updatedUser = await prisma.user.update({
      where: { idUser },
      data: updateData,
    });

    // Hide password hash from response
    const { password: _, ...resultData } = updatedUser;

    res.json({
      message: "Profil berhasil diperbarui",
      user: resultData,
    });
  } catch (error) {
    next(error);
  }
});

// PUT update user shipping address (structured JSON inside alamatPengiriman)
app.put("/api/users/:idUser/address", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const {
      recipientName,
      phone,
      province,
      city,
      district,
      postalCode,
      fullAddress,
      lat,
      lng,
    } = req.body;

    const addressJson = JSON.stringify({
      recipientName,
      phone,
      province,
      city,
      district,
      postalCode,
      fullAddress,
      lat,
      lng,
    });

    const updatedUser = await prisma.user.update({
      where: { idUser },
      data: {
        alamatPengiriman: addressJson,
      },
    });

    // Hide password hash from response
    const { password: _, ...resultData } = updatedUser;

    res.json({
      message: "Alamat pengiriman berhasil diperbarui",
      user: resultData,
    });
  } catch (error) {
    next(error);
  }
});

// POST send OTP to new phone number
app.post("/api/users/:idUser/change-phone/send-otp", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const { newPhone } = req.body;

    if (!newPhone) {
      return res
        .status(400)
        .json({ error: "Nomor telepon baru tidak boleh kosong" });
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { idUser },
    });
    if (!existingUser) {
      return res.status(404).json({ error: "User tidak ditemukan" });
    }

    // Generate 6-digit OTP
    const otp = generateOtp();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity

    // Store in-memory
    phoneOtpStore.set(idUser, { newPhone, otp, expiresAt });

    // Send OTP via phone gateway or fallback to console log
    await sendOtpPhone(newPhone, otp);

    res.json({
      message:
        "Kode verifikasi OTP berhasil dikirim ke nomor telepon baru Anda",
      testOtp: otp, // Returned for testing via subagent/browser scripts
    });
  } catch (error) {
    next(error);
  }
});

// POST verify OTP for changing phone number
app.post(
  "/api/users/:idUser/change-phone/verify-otp",
  async (req, res, next) => {
    try {
      const { idUser } = req.params;
      const { otp, newPhone } = req.body;

      if (!otp) {
        return res.status(400).json({ error: "Kode OTP harus diisi" });
      }

      const storedData = phoneOtpStore.get(idUser);
      if (!storedData) {
        return res.status(400).json({
          error: "Tidak ada pengajuan ganti nomor telepon untuk pengguna ini",
        });
      }

      if (storedData.newPhone !== newPhone) {
        return res.status(400).json({
          error: "Nomor telepon tidak cocok dengan data verifikasi awal",
        });
      }

      if (Date.now() > storedData.expiresAt) {
        phoneOtpStore.delete(idUser);
        return res.status(400).json({
          error: "Kode OTP telah kedaluwarsa. Silakan kirim ulang kode",
        });
      }

      if (storedData.otp !== otp) {
        return res.status(400).json({ error: "Kode OTP salah" });
      }

      // Valid OTP! Update database
      const updatedUser = await prisma.user.update({
        where: { idUser },
        data: {
          noTelepon: newPhone,
        },
      });

      // Clear OTP store
      phoneOtpStore.delete(idUser);

      // Strip password from payload
      const { password: _, ...resultData } = updatedUser;

      res.json({
        message: "Nomor telepon berhasil diperbarui",
        user: resultData,
      });
    } catch (error) {
      next(error);
    }
  },
);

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
      res.status(201).json({
        message: "Successfully inserted bulk categories",
        count: result.count,
      });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const { idKategori, namaKategori } = req.body;
    const finalId =
      idKategori !== undefined && idKategori !== null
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

// PUT update a category (KATEGORI)
app.put("/api/kategori/:idKategori", async (req, res, next) => {
  try {
    const { idKategori } = req.params;
    const { namaKategori } = req.body;

    if (!namaKategori || namaKategori.trim() === "") {
      res.status(400).json({ error: "Nama kategori tidak boleh kosong" });
      return;
    }

    const updated = await prisma.kategori.update({
      where: { idKategori },
      data: { namaKategori: namaKategori.trim() },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// DELETE a category (KATEGORI)
app.delete("/api/kategori/:idKategori", async (req, res, next) => {
  try {
    const { idKategori } = req.params;

    const cat = await prisma.kategori.findUnique({
      where: { idKategori },
    });
    if (!cat) {
      res.status(404).json({ error: "Kategori tidak ditemukan" });
      return;
    }

    const deleted = await prisma.kategori.delete({
      where: { idKategori },
    });

    res.json(deleted);
  } catch (error) {
    if (error.code === "P2003") {
      res.status(400).json({
        error:
          "Gagal menghapus kategori. Kategori atau produk di dalamnya sedang digunakan oleh transaksi pesanan yang aktif.",
      });
    } else {
      next(error);
    }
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
        const {
          idKategori,
          kodeProduk,
          namaProduk,
          harga,
          stok,
          statusStok,
          kondisi,
          deskripsi,
        } = item;

        if (!idKategori) {
          res.status(400).json({
            error: `idKategori is required for item at index ${index}`,
          });
          return;
        }

        const hasCat = await categoryExists(idKategori);
        if (!hasCat) {
          res.status(400).json({
            error: `Category with ID '${idKategori}' does not exist (item at index ${index})`,
          });
          return;
        }

        if (kondisi && kondisi !== "baru" && kondisi !== "bekas") {
          res.status(400).json({
            error: `Kondisi must be 'baru' or 'bekas' (item at index ${index})`,
          });
          return;
        }

        let finalKode;
        if (kodeProduk !== undefined && kodeProduk !== null) {
          finalKode = String(kodeProduk);
        } else {
          currentLastId = generateNextId(currentLastId, "P", 4);
          finalKode = currentLastId;
        }

        const finalStok =
          stok !== undefined && stok !== null ? Number(stok) : 0;
        const finalStatus =
          statusStok || (finalStok > 0 ? "Tersedia" : "Habis");

        data.push({
          idKategori,
          kodeProduk: finalKode,
          namaProduk: namaProduk || null,
          harga: harga !== undefined && harga !== null ? Number(harga) : null,
          stok: finalStok,
          statusStok: finalStatus,
          kondisi: kondisi || null,
          deskripsi: deskripsi || null,
        });
      }

      const result = await prisma.produk.createMany({ data });
      res.status(201).json({
        message: "Successfully inserted bulk products",
        count: result.count,
      });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const {
      idKategori,
      kodeProduk,
      namaProduk,
      harga,
      stok,
      statusStok,
      kondisi,
      deskripsi,
      urlGambar,
    } = req.body;

    if (!idKategori) {
      res.status(400).json({ error: "idKategori is required" });
      return;
    }

    const hasCat = await categoryExists(idKategori);
    if (!hasCat) {
      res
        .status(400)
        .json({ error: `Category with ID '${idKategori}' does not exist` });
      return;
    }

    if (kondisi && kondisi !== "baru" && kondisi !== "bekas") {
      res.status(400).json({ error: "Kondisi must be 'baru' or 'bekas'" });
      return;
    }

    const finalKode =
      kodeProduk !== undefined && kodeProduk !== null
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
        deskripsi: deskripsi || null,
        urlGambar: urlGambar || null,
      },
    });

    res.status(201).json(newProduk);
  } catch (error) {
    next(error);
  }
});

// GET a single product by composite ID (PRODUK)
app.get("/api/produk/:idKategori/:kodeProduk", async (req, res, next) => {
  try {
    const { idKategori, kodeProduk } = req.params;

    const prod = await prisma.produk.findUnique({
      where: {
        idKategori_kodeProduk: { idKategori, kodeProduk },
      },
      include: {
        kategori: true,
      },
    });

    if (!prod) {
      res.status(404).json({ error: "Produk tidak ditemukan" });
      return;
    }

    res.json(prod);
  } catch (error) {
    next(error);
  }
});

// GET product detail page (static view)
app.get("/detail-produk/:idKategori/:kodeProduk", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/user/detail-produk/index.html"));
});

// GET product detail data for detail page
app.get(
  "/api/detail-produk/:idKategori/:kodeProduk",
  async (req, res, next) => {
    try {
      const { idKategori, kodeProduk } = req.params;

      const prod = await prisma.produk.findUnique({
        where: {
          idKategori_kodeProduk: { idKategori, kodeProduk },
        },
        include: {
          kategori: true,
        },
      });

      if (!prod) {
        res.status(404).json({ error: "Produk tidak ditemukan" });
        return;
      }

      res.json({
        idKategori: prod.idKategori,
        kodeProduk: prod.kodeProduk,
        namaProduk: prod.namaProduk,
        harga: prod.harga,
        stok: prod.stok,
        statusStok: prod.statusStok,
        kondisi: prod.kondisi,
        kategori: {
          idKategori: prod.kategori.idKategori,
          namaKategori: prod.kategori.namaKategori,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

// PUT update a product (PRODUK)
app.put("/api/produk/:idKategori/:kodeProduk", async (req, res, next) => {
  try {
    const { idKategori, kodeProduk } = req.params;
    const {
      idKategori: newIdKategori,
      namaProduk,
      harga,
      stok,
      statusStok,
      kondisi,
      deskripsi,
      urlGambar,
    } = req.body;

    // Check if product exists
    const existing = await prisma.produk.findUnique({
      where: {
        idKategori_kodeProduk: { idKategori, kodeProduk },
      },
    });

    if (!existing) {
      res.status(404).json({ error: "Produk tidak ditemukan" });
      return;
    }

    const finalIdKategori = newIdKategori || idKategori;

    // Check category if it changed
    if (finalIdKategori !== idKategori) {
      const catExists = await prisma.kategori.findUnique({
        where: { idKategori: finalIdKategori },
      });
      if (!catExists) {
        res.status(400).json({
          error: `Kategori dengan ID '${finalIdKategori}' tidak ditemukan`,
        });
        return;
      }

      // Check if duplicate combination exists
      const duplicate = await prisma.produk.findUnique({
        where: {
          idKategori_kodeProduk: { idKategori: finalIdKategori, kodeProduk },
        },
      });
      if (duplicate) {
        res.status(400).json({
          error: `Produk dengan kode '${kodeProduk}' sudah ada di kategori '${finalIdKategori}'`,
        });
        return;
      }
    }

    const finalStok =
      stok !== undefined && stok !== null ? Number(stok) : existing.stok;
    const finalStatus = statusStok || (finalStok > 0 ? "Tersedia" : "Habis");

    // Perform update
    let updated;
    if (finalIdKategori !== idKategori) {
      // Recreate record inside transaction to handle key change
      updated = await prisma.$transaction(async (tx) => {
        await tx.produk.delete({
          where: { idKategori_kodeProduk: { idKategori, kodeProduk } },
        });
        return tx.produk.create({
          data: {
            idKategori: finalIdKategori,
            kodeProduk,
            namaProduk:
              namaProduk !== undefined ? namaProduk : existing.namaProduk,
            harga:
              harga !== undefined && harga !== null
                ? Number(harga)
                : existing.harga,
            stok: finalStok,
            statusStok: finalStatus,
            kondisi: kondisi !== undefined ? kondisi : existing.kondisi,
            deskripsi: deskripsi !== undefined ? deskripsi : existing.deskripsi,
            urlGambar: urlGambar !== undefined ? urlGambar : existing.urlGambar,
          },
        });
      });
    } else {
      updated = await prisma.produk.update({
        where: {
          idKategori_kodeProduk: { idKategori, kodeProduk },
        },
        data: {
          namaProduk: namaProduk !== undefined ? namaProduk : undefined,
          harga:
            harga !== undefined && harga !== null ? Number(harga) : undefined,
          stok: finalStok,
          statusStok: finalStatus,
          kondisi: kondisi !== undefined ? kondisi : undefined,
          deskripsi: deskripsi !== undefined ? deskripsi : undefined,
          urlGambar: urlGambar !== undefined ? urlGambar : undefined,
        },
      });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// DELETE a product (PRODUK)
app.delete("/api/produk/:idKategori/:kodeProduk", async (req, res, next) => {
  try {
    const { idKategori, kodeProduk } = req.params;

    const prod = await prisma.produk.findUnique({
      where: {
        idKategori_kodeProduk: { idKategori, kodeProduk },
      },
    });

    if (!prod) {
      res.status(404).json({ error: "Produk tidak ditemukan" });
      return;
    }

    const deleted = await prisma.produk.delete({
      where: {
        idKategori_kodeProduk: { idKategori, kodeProduk },
      },
    });

    res.json(deleted);
  } catch (error) {
    if (error.code === "P2003") {
      res.status(400).json({
        error:
          "Gagal menghapus produk. Produk sedang digunakan oleh transaksi pesanan yang aktif.",
      });
    } else {
      next(error);
    }
  }
});

// Helper to automatically transition unpaid expired orders and restore stock
async function expireUnpaidOrders() {
  const now = new Date();
  
  // Find all unpaid expired orders
  const expiredOrders = await prisma.pesanan.findMany({
    where: {
      statusPembayaran: "Belum Bayar",
      batasWaktuPembayaran: { lte: now }
    },
    include: {
      detailPesanan: true
    }
  });

  if (expiredOrders.length === 0) return;

  // Run transaction to expire orders and restore stock
  await prisma.$transaction(async (tx) => {
    // 1. Update status for each expired order using the compound primary key
    for (const order of expiredOrders) {
      await tx.pesanan.update({
        where: {
          idUser_idPesanan: {
            idUser: order.idUser,
            idPesanan: order.idPesanan
          }
        },
        data: {
          statusPembayaran: "Kadaluarsa",
          statusPesanan: "Batal"
        }
      });

      // 2. Restore stock for each item in this expired order
      for (const item of order.detailPesanan) {
        await tx.produk.update({
          where: {
            idKategori_kodeProduk: {
              idKategori: item.idKategori,
              kodeProduk: item.kodeProduk
            }
          },
          data: {
            stok: {
              increment: item.jumlah
            }
          }
        });

        // Query the new stock to determine if it should be marked active
        const product = await tx.produk.findUnique({
          where: {
            idKategori_kodeProduk: {
              idKategori: item.idKategori,
              kodeProduk: item.kodeProduk
            }
          },
          select: { stok: true }
        });

        if (product && product.stok > 0) {
          await tx.produk.update({
            where: {
              idKategori_kodeProduk: {
                idKategori: item.idKategori,
                kodeProduk: item.kodeProduk
              }
            },
            data: {
              statusStok: "Aktif"
            }
          });
        }
      }
    }
  });
}

// GET all orders for Admin (PESANAN)
app.get("/api/admin/pesanan", async (req, res, next) => {
  try {
    const pesanan = await prisma.pesanan.findMany({
      include: {
        user: {
          select: {
            idUser: true,
            namaUser: true,
            email: true,
            noTelepon: true,
            alamatPengiriman: true,
          },
        },
        detailPesanan: {
          include: {
            produk: true,
          },
        },
      },
      orderBy: {
        tanggalPesanan: "desc",
      },
    });
    res.json(pesanan);
  } catch (error) {
    next(error);
  }
});

// PUT update order status for Admin (PESANAN)
app.put("/api/admin/pesanan/:idUser/:idPesanan", async (req, res, next) => {
  try {
    const { idUser, idPesanan } = req.params;
    const { statusPesanan, statusPembayaran } = req.body;

    const orderExists = await prisma.pesanan.findUnique({
      where: {
        idUser_idPesanan: { idUser, idPesanan },
      },
    });

    if (!orderExists) {
      res.status(404).json({ error: `Pesanan tidak ditemukan` });
      return;
    }

    const updated = await prisma.pesanan.update({
      where: {
        idUser_idPesanan: { idUser, idPesanan },
      },
      data: {
        statusPesanan: statusPesanan !== undefined ? statusPesanan : undefined,
        statusPembayaran:
          statusPembayaran !== undefined ? statusPembayaran : undefined,
      },
      include: {
        user: {
          select: {
            idUser: true,
            namaUser: true,
            email: true,
            noTelepon: true,
            alamatPengiriman: true,
          },
        },
        detailPesanan: {
          include: {
            produk: true,
          },
        },
      },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// GET statistics and data summary for Admin Dashboard (PESANAN, PRODUK, USERS)
app.get("/api/admin/dashboard-stats", async (req, res, next) => {
  try {
    // 1. Total Revenue (sum of totalHarga where statusPembayaran = 'Lunas')
    const ordersLunas = await prisma.pesanan.findMany({
      where: {
        statusPembayaran: "Lunas",
      },
      select: {
        totalHarga: true,
        tanggalPesanan: true,
      },
    });

    let totalRevenue = 0;
    ordersLunas.forEach((o) => {
      if (o.totalHarga) {
        totalRevenue += Number(o.totalHarga);
      }
    });

    // Calculate growth: revenue this month vs last month
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      0,
      23,
      59,
      59,
      999,
    );

    let revenueThisMonth = 0;
    let revenueLastMonth = 0;

    ordersLunas.forEach((o) => {
      if (!o.tanggalPesanan) return;
      const tDate = new Date(o.tanggalPesanan);
      if (tDate >= startOfThisMonth) {
        revenueThisMonth += Number(o.totalHarga || 0);
      } else if (tDate >= startOfLastMonth && tDate <= endOfLastMonth) {
        revenueLastMonth += Number(o.totalHarga || 0);
      }
    });

    let revenueGrowthStr = "↑ 0% bulan ini"; // Fallback default growth
    if (revenueLastMonth > 0) {
      const growthPercent = Math.round(
        ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100,
      );
      revenueGrowthStr =
        (growthPercent >= 0 ? "↑ " : "↓ ") +
        Math.abs(growthPercent) +
        "% bulan ini";
    } else if (revenueThisMonth > 0) {
      revenueGrowthStr = "↑ 100% bulan ini";
    }

    // 2. Total Orders
    const totalOrders = await prisma.pesanan.count();

    // Growth of orders this month
    const ordersThisMonth = await prisma.pesanan.count({
      where: {
        tanggalPesanan: {
          gte: startOfThisMonth,
        },
      },
    });
    const ordersGrowthStr = `↑ ${ordersThisMonth} pesanan baru`;

    // 3. Total Customers (role = 'pelanggan')
    const totalCustomers = await prisma.user.count({
      where: {
        role: "pelanggan",
      },
    });

    const activeCustomers = await prisma.user.count({
      where: {
        role: "pelanggan",
        statusUser: "Aktif",
      },
    });
    const customersGrowthStr = `↑ ${activeCustomers} pelanggan aktif`;

    // 4. Active Products (stok > 0)
    const totalProducts = await prisma.produk.count({
      where: {
        stok: {
          gt: 0,
        },
      },
    });
    const totalCategories = await prisma.kategori.count();
    const productsInfoStr = `dari ${totalCategories} kategori`;

    // 5. Latest Orders
    const latestOrders = await prisma.pesanan.findMany({
      take: 5,
      orderBy: {
        tanggalPesanan: "desc",
      },
      include: {
        user: {
          select: {
            namaUser: true,
          },
        },
      },
    });

    const formattedLatestOrders = latestOrders.map((o) => ({
      idPesanan: o.idPesanan,
      customerName: o.user ? o.user.namaUser : "Pelanggan Umum",
      totalHarga: Number(o.totalHarga || 0),
      statusPesanan: o.statusPesanan || "Menunggu",
      statusPembayaran: o.statusPembayaran || "Belum Bayar",
    }));

    // 6. Top Products (aggregated from DetailPesanan)
    const topSellingGroup = await prisma.detailPesanan.groupBy({
      by: ["idKategori", "kodeProduk"],
      _sum: {
        jumlah: true,
      },
      orderBy: {
        _sum: {
          jumlah: "desc",
        },
      },
      take: 4,
    });

    const topProducts = [];
    for (const group of topSellingGroup) {
      const prod = await prisma.produk.findUnique({
        where: {
          idKategori_kodeProduk: {
            idKategori: group.idKategori,
            kodeProduk: group.kodeProduk,
          },
        },
        include: {
          kategori: true,
        },
      });
      if (prod) {
        topProducts.push({
          namaProduk: prod.namaProduk,
          kategori: prod.kategori ? prod.kategori.namaKategori : "Kategori",
          harga: Number(prod.harga || 0),
          terjual: group._sum.jumlah || 0,
        });
      }
    }

    // Fallback if topProducts is empty
    if (topProducts.length === 0) {
      // No fallback data dummy
    }

    // 7. Last 7 Days Revenue
    const last7DaysData = [];
    const daysName = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const revenueMap = {};

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayIndex = d.getDay();
      const customDayName = daysName[dayIndex];
      revenueMap[customDayName] = {
        amount: 0,
        rawDate: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
      };
    }

    ordersLunas.forEach((o) => {
      if (!o.tanggalPesanan) return;
      const tDate = new Date(o.tanggalPesanan);
      const tDateNormalized = new Date(
        tDate.getFullYear(),
        tDate.getMonth(),
        tDate.getDate(),
      );

      Object.keys(revenueMap).forEach((day) => {
        const targetDate = revenueMap[day].rawDate;
        if (tDateNormalized.getTime() === targetDate.getTime()) {
          revenueMap[day].amount += Number(o.totalHarga || 0);
        }
      });
    });

    const daysOrdered = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const chartData = daysOrdered.map((dayName) => {
      const revenueInfo = revenueMap[dayName] || { amount: 0 };
      return {
        label: dayName,
        value: revenueInfo.amount,
      };
    });

    // Check if chart has only 0 values.
    const hasData = chartData.some((d) => d.value > 0);
    if (!hasData) {
      // No fallback data dummy
    }

    res.json({
      stats: {
        totalRevenue,
        revenueGrowthStr,
        totalOrders,
        ordersGrowthStr,
        totalCustomers,
        customersGrowthStr,
        totalProducts,
        productsInfoStr,
      },
      latestOrders: formattedLatestOrders,
      topProducts,
      chartData,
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

// GET a single order for a user (PESANAN)
app.get("/api/pesanan/:idUser/:idPesanan", async (req, res, next) => {
  try {
    const { idUser, idPesanan } = req.params;

    let order = await prisma.pesanan.findUnique({
      where: {
        idUser_idPesanan: { idUser, idPesanan },
      },
      include: {
        user: {
          select: {
            idUser: true,
            namaUser: true,
            email: true,
            alamatPengiriman: true,
          },
        },
        detailPesanan: {
          include: {
            produk: true,
          },
        },
      },
    });

    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan" });
      return;
    }
    // Hitung subtotal asli dari detail pesanan
    const subtotalAsli = order.detailPesanan.reduce(
      (sum, d) => sum + Number(d.hargaPerProduk || 0) * (d.jumlah || 0),
      0,
    );
    const ongkirAsli = Number(order.ongkir || 0);
    const totalBeforeDiscount = subtotalAsli + ongkirAsli;

    // Cek & assign voucher reward jika spend >= 300k
    let voucherReward = null;
    if (totalBeforeDiscount >= 300000) {
      // Cari voucher reward yang tersedia di database (tipeDiskon PERSEN)
      const rewardDiskon = await prisma.diskon.findFirst({
        where: { tipeDiskon: "PERSEN" },
        orderBy: { idDiskon: "asc" },
      });

      if (rewardDiskon) {
        // Upsert: buat record baru ATAU reset isUsed=false jika sudah pernah dipakai
        // Sehingga voucher bisa dipakai lagi setiap kali user spend >= 300k
        await prisma.userDiskon.upsert({
          where: { idUser_idDiskon: { idUser, idDiskon: rewardDiskon.idDiskon } },
          update: { isUsed: false },   // reset agar bisa dipakai lagi
          create: { idUser, idDiskon: rewardDiskon.idDiskon, isUsed: false },
        });
        voucherReward = {
          kodeVoucher: rewardDiskon.kodeVoucher,
          namaDiskon: rewardDiskon.namaDiskon,
          tipeDiskon: rewardDiskon.tipeDiskon,
          nilaiDiskon: Number(rewardDiskon.nilaiDiskon),
        };
      }
    }

    const items = order.detailPesanan.map((d) => ({
      icon: "🛒",
      nama: d.produk?.namaProduk || "Produk",
      jumlah: d.jumlah || 0,
      harga: Number(d.hargaPerProduk || 0),
    }));

    const formattedTime = order.tanggalPesanan
      ? new Date(order.tanggalPesanan).toLocaleString("id-ID", {
          day: "2-digit",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    res.json({
      idUser: order.idUser,
      idPesanan: order.idPesanan,
      totalBayar: Number(order.totalHarga || 0) + ongkirAsli,
      subtotal: subtotalAsli,
      ongkir: ongkirAsli,
      metodePembayaran: "QRIS All Payment",
      statusPembayaran: order.statusPembayaran || "Belum Bayar",
      waktuLunas: formattedTime,
      batasWaktu: "22–24 Juni 2025",
      batasWaktuPembayaran: order.batasWaktuPembayaran,
      alamatPengiriman: order.user?.alamatPengiriman || "",
      emailCustomer: order.user?.email || "",
      items,
      voucherReward, // null jika tidak eligible, atau objek voucher jika eligible
    });
  } catch (error) {
    next(error);
  }
});

// GET selesai pembayaran page (static view)
app.get("/selesai-pembayaran/:idUser/:idPesanan", (req, res) => {
  res.sendFile(
    path.join(__dirname, "../public/user/selesai-pembayaran/index.html"),
  );
});

// POST check payment deadline and cancel/delete if expired (PESANAN)
app.post("/api/pesanan/check-deadline/:idUser/:idPesanan", async (req, res, next) => {
  try {
    const { idUser, idPesanan } = req.params;

    const order = await prisma.pesanan.findUnique({
      where: {
        idUser_idPesanan: { idUser, idPesanan },
      },
      include: {
        detailPesanan: true,
      },
    });

    if (!order) {
      res.status(404).json({ error: "Pesanan tidak ditemukan" });
      return;
    }

    const now = new Date();
    const isExpired = order.statusPembayaran === "Belum Bayar" && order.batasWaktuPembayaran && new Date(order.batasWaktuPembayaran) <= now;

    if (isExpired) {
      // Run transaction to restore stock and delete order
      await prisma.$transaction(async (tx) => {
        // Restore stock
        for (const item of order.detailPesanan) {
          await tx.produk.update({
            where: {
              idKategori_kodeProduk: {
                idKategori: item.idKategori,
                kodeProduk: item.kodeProduk,
              },
            },
            data: {
              stok: {
                increment: item.jumlah,
              },
            },
          });

          // Check if product stock > 0, make active
          const product = await tx.produk.findUnique({
            where: {
              idKategori_kodeProduk: {
                idKategori: item.idKategori,
                kodeProduk: item.kodeProduk,
              },
            },
            select: { stok: true },
          });

          if (product && product.stok > 0) {
            await tx.produk.update({
              where: {
                idKategori_kodeProduk: {
                  idKategori: item.idKategori,
                  kodeProduk: item.kodeProduk,
                },
              },
              data: {
                statusStok: "Aktif",
              },
            });
          }
        }

        // Delete order record (onDelete: Cascade will delete detailPesanan)
        await tx.pesanan.delete({
          where: {
            idUser_idPesanan: { idUser, idPesanan },
          },
        });
      });

      res.json({ expired: true, message: "Batas waktu pembayaran telah habis. Pesanan telah dibatalkan." });
      return;
    }

    res.json({ expired: false });
  } catch (error) {
    next(error);
  }
});

// POST upload bukti pembayaran (Base64)
app.post("/api/pesanan/:idUser/:idPesanan/upload-bukti", async (req, res, next) => {
  try {
    const { idUser, idPesanan } = req.params;
    const { buktiPembayaran } = req.body;

    if (!buktiPembayaran) {
      res.status(400).json({ error: "Bukti pembayaran (base64 string) diperlukan" });
      return;
    }

    const orderExists = await prisma.pesanan.findUnique({
      where: {
        idUser_idPesanan: { idUser, idPesanan },
      },
      include: {
        detailPesanan: true,
      },
    });

    if (!orderExists) {
      res.status(404).json({ error: "Pesanan tidak ditemukan" });
      return;
    }

    const now = new Date();
    const isExpired = orderExists.statusPembayaran === "Belum Bayar" && orderExists.batasWaktuPembayaran && new Date(orderExists.batasWaktuPembayaran) <= now;

    if (isExpired) {
      // Run transaction to restore stock and delete order
      await prisma.$transaction(async (tx) => {
        // Restore stock
        for (const item of orderExists.detailPesanan) {
          await tx.produk.update({
            where: {
              idKategori_kodeProduk: {
                idKategori: item.idKategori,
                kodeProduk: item.kodeProduk,
              },
            },
            data: {
              stok: {
                increment: item.jumlah,
              },
            },
          });

          // Check if product stock > 0, make active
          const product = await tx.produk.findUnique({
            where: {
              idKategori_kodeProduk: {
                idKategori: item.idKategori,
                kodeProduk: item.kodeProduk,
              },
            },
            select: { stok: true },
          });

          if (product && product.stok > 0) {
            await tx.produk.update({
              where: {
                idKategori_kodeProduk: {
                  idKategori: item.idKategori,
                  kodeProduk: item.kodeProduk,
                },
              },
              data: {
                statusStok: "Aktif",
              },
            });
          }
        }

        // Delete order record (onDelete: Cascade will delete detailPesanan)
        await tx.pesanan.delete({
          where: {
            idUser_idPesanan: { idUser, idPesanan },
          },
        });
      });

      res.status(400).json({ error: "Batas waktu pembayaran telah habis. Pesanan telah dibatalkan." });
      return;
    }

    // Match base64 pattern
    const matches = buktiPembayaran.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      res.status(400).json({ error: "Format file tidak valid. Pastikan formatnya base64 image data URL." });
      return;
    }

    const mimeType = matches[1];
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, "base64");

    // Determine extension
    let ext = "png";
    if (mimeType === "image/jpeg" || mimeType === "image/jpg") ext = "jpg";
    else if (mimeType === "image/gif") ext = "gif";
    else if (mimeType === "image/webp") ext = "webp";

    const fs = require("fs");
    const fileName = `bukti_${idUser}_${idPesanan}.${ext}`;
    const uploadDir = path.join(__dirname, "../public/uploads/bukti-pembayaran");

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, fileName);
    fs.writeFileSync(filePath, buffer);

    const relativeUrl = `/uploads/bukti-pembayaran/${fileName}`;

    // Update database
    await prisma.pesanan.update({
      where: {
        idUser_idPesanan: { idUser, idPesanan },
      },
      data: {
        statusPembayaran: "Checking",
        buktiPembayaran: relativeUrl,
      },
    });

    res.json({
      message: "Bukti pembayaran berhasil diunggah",
      buktiPembayaran: relativeUrl,
    });
  } catch (error) {
    next(error);
  }
});

// POST simulate skip day for all orders of a user
app.post("/api/pesanan/simulate-skip-day/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;

    const userExists = await prisma.user.findUnique({
      where: { idUser },
    });
    if (!userExists) {
      res.status(404).json({ error: `User with ID '${idUser}' not found` });
      return;
    }

    // Find all orders for this user
    const orders = await prisma.pesanan.findMany({
      where: { idUser }
    });

    console.log(`[DEBUG_SKIP] Found ${orders.length} orders for ${idUser}`);

    // Shift dates backward by 24 hours
    for (const order of orders) {
      if (order.tanggalPesanan) {
        const oldTanggal = order.tanggalPesanan;
        const newTanggal = new Date(new Date(order.tanggalPesanan).getTime() - 24 * 60 * 60 * 1000);
        const newBatas = order.batasWaktuPembayaran
          ? new Date(new Date(order.batasWaktuPembayaran).getTime() - 24 * 60 * 60 * 1000)
          : null;

        console.log(`[DEBUG_SKIP] Shifting order ${order.idPesanan}: oldTanggal=${oldTanggal}, newTanggal=${newTanggal}`);

        await prisma.pesanan.update({
          where: {
            idUser_idPesanan: { idUser, idPesanan: order.idPesanan }
          },
          data: {
            tanggalPesanan: newTanggal,
            batasWaktuPembayaran: newBatas
          }
        });
      }
    }

    res.json({ message: "Simulated skip day by 1 day successfully" });
  } catch (error) {
    next(error);
  }
});

// POST a new order/cart (PESANAN & DETAIL_PESANAN)
app.post("/api/pesanan", async (req, res, next) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        error:
          "Request body is missing. Make sure you set 'Content-Type: application/json' and send a valid JSON body.",
      });
    }
    // A. JIKA REQUEST BERUPA ARRAY (BULK INSERT)
    if (Array.isArray(req.body)) {
      const userNextIdMap = {};
      const userDiskonEligibility = {}; // Track which users are eligible for diskon (spent > 300k)
      const getNextIdForUser = async (idUser) => {
        if (userNextIdMap[idUser] === undefined) {
          const maxPesanan = await prisma.pesanan.findFirst({
            where: { idUser },
            orderBy: { idPesanan: "desc" },
          });
          userNextIdMap[idUser] = maxPesanan ? maxPesanan.idPesanan : null;
        }
        userNextIdMap[idUser] = generateNextId(userNextIdMap[idUser], "PSN", 4);
        return userNextIdMap[idUser];
      };

      const ordersToCreate = [];
      const detailsToCreate = [];
      const stockDecrements = [];

      for (let index = 0; index < req.body.length; index++) {
        const orderData = req.body[index];
        const {
          idUser,
          ongkir,
          diskon,
          promoCode,
          items,
          statusPesanan,
          statusPembayaran,
          tanggalPesanan,
        } = orderData;

        if (!idUser) {
          res
            .status(400)
            .json({ error: `idUser is required for order at index ${index}` });
          return;
        }

        const userExists = await prisma.user.findUnique({
          where: { idUser },
        });
        if (!userExists) {
          res.status(404).json({
            error: `User with ID '${idUser}' not found for order at index ${index}`,
          });
          return;
        }

        if (!Array.isArray(items) || items.length === 0) {
          res.status(400).json({
            error: `items must be a non-empty array for order at index ${index}`,
          });
          return;
        }

        let calculatedTotal = 0;
        let currentDetailId = null;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const { idKategori, kodeProduk, jumlah } = item;

          if (!idKategori || !kodeProduk || !jumlah || jumlah <= 0) {
            res.status(400).json({
              error: `Each item must have idKategori, kodeProduk, and a positive jumlah (order index ${index}, item index ${i})`,
            });
            return;
          }

          const product = await prisma.produk.findUnique({
            where: {
              idKategori_kodeProduk: { idKategori, kodeProduk },
            },
          });

          if (!product) {
            res.status(404).json({
              error: `Product with idKategori '${idKategori}' and kodeProduk '${kodeProduk}' not found (order index ${index}, item index ${i})`,
            });
            return;
          }

          if (product.stok < jumlah) {
            res.status(400).json({
              error: `Insufficient stock for product '${product.namaProduk}'. Available: ${product.stok}, Requested: ${jumlah} (order index ${index}, item index ${i})`,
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
            hargaPerProduk: product.harga,
          });

          stockDecrements.push({
            idKategori,
            kodeProduk,
            jumlah: Number(jumlah),
          });
        }

        const nextIdPesanan = await getNextIdForUser(idUser);
        const finalTotal = Math.max(0, calculatedTotal - Number(diskon || 0));
        const finalOngkir =
          ongkir !== undefined && ongkir !== null ? Number(ongkir) : 0;

        // Check if user qualifies for diskon (spend >= 300k before discount)
        const totalBeforeDiscount = calculatedTotal + finalOngkir;
        const qualifiesFromThisOrder = totalBeforeDiscount >= 300000;

        if (userDiskonEligibility[idUser] === undefined) {
          userDiskonEligibility[idUser] = userExists.isDiskon;
        }

        if (promoCode === "HEMAT001") {
          userDiskonEligibility[idUser] = qualifiesFromThisOrder;
        } else {
          userDiskonEligibility[idUser] = userDiskonEligibility[idUser] || qualifiesFromThisOrder;
        }

        const orderDate = tanggalPesanan ? new Date(tanggalPesanan) : new Date();
        const deliveryDeadline = new Date(orderDate.getTime() + 1 * 24 * 60 * 60 * 1000);

        ordersToCreate.push({
          idUser,
          idPesanan: nextIdPesanan,
          totalHarga: finalTotal,
          ongkir: finalOngkir,
          statusPesanan: statusPesanan || "Diproses",
          statusPembayaran: statusPembayaran || "Belum Bayar",
          tanggalPesanan: orderDate,
          batasWaktuPembayaran: deliveryDeadline,
        });

        // Map the details' idPesanan to the generated one
        const startIdx = detailsToCreate.length - items.length;
        for (let k = startIdx; k < detailsToCreate.length; k++) {
          detailsToCreate[k].idPesanan = nextIdPesanan;
        }
      }

      // Execute transaction for bulk insert
      await prisma.$transaction([
        ...ordersToCreate.map((order) =>
          prisma.pesanan.create({ data: order }),
        ),
        prisma.detailPesanan.createMany({ data: detailsToCreate }),
        ...stockDecrements.map((item) =>
          prisma.produk.update({
            where: {
              idKategori_kodeProduk: {
                idKategori: item.idKategori,
                kodeProduk: item.kodeProduk,
              },
            },
            data: {
              stok: {
                decrement: item.jumlah,
              },
            },
          }),
        ),
        ...[...new Set(ordersToCreate.map((o) => o.idUser))].map((idUser) =>
          prisma.user.update({
            where: { idUser },
            data: { isDiskon: userDiskonEligibility[idUser] === true },
          }),
        ),
      ]);

      // Stock clamp & update statusStok
      await prisma.produk.updateMany({
        where: {
          stok: {
            lte: 0,
          },
        },
        data: {
          stok: 0,
          statusStok: "Habis",
        },
      });

      res.status(201).json({
        message: "Bulk orders successfully created",
        count: ordersToCreate.length,
      });
      return;
    }

    // B. JIKA REQUEST BERUPA SINGLE OBJECT
    const { idUser, ongkir, kodeVoucher, items } = req.body;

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
          error: `Each item must have idKategori, kodeProduk, and a positive jumlah (item at index ${i})`,
        });
        return;
      }

      const product = await prisma.produk.findUnique({
        where: {
          idKategori_kodeProduk: { idKategori, kodeProduk },
        },
      });

      if (!product) {
        res.status(404).json({
          error: `Product with idKategori '${idKategori}' and kodeProduk '${kodeProduk}' not found (item at index ${i})`,
        });
        return;
      }

      if (product.stok < jumlah) {
        res.status(400).json({
          error: `Insufficient stock for product '${product.namaProduk}'. Available: ${product.stok}, Requested: ${jumlah} (item at index ${i})`,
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
        hargaPerProduk: product.harga,
      });
    }

    // Validasi dan hitung potongan voucher (jika ada kodeVoucher)
    let potonganDiskon = 0;
    let idDiskonDipakai = null;
    if (kodeVoucher) {
      const diskonData = await prisma.diskon.findUnique({
        where: { kodeVoucher: kodeVoucher.toUpperCase() },
      });
      if (!diskonData) {
        return res.status(400).json({ error: "Kode voucher tidak valid" });
      }
      const userDiskonData = await prisma.userDiskon.findUnique({
        where: { idUser_idDiskon: { idUser, idDiskon: diskonData.idDiskon } },
      });
      if (!userDiskonData) {
        return res.status(403).json({ error: "Kamu tidak memiliki voucher ini" });
      }
      if (userDiskonData.isUsed) {
        return res.status(400).json({ error: "Voucher sudah pernah dipakai" });
      }
      if (diskonData.tipeDiskon === "PERSEN") {
        potonganDiskon = Math.round((calculatedTotal * Number(diskonData.nilaiDiskon)) / 100);
      } else {
        potonganDiskon = Math.min(Number(diskonData.nilaiDiskon), calculatedTotal);
      }
      idDiskonDipakai = diskonData.idDiskon;
    }

    // Generate next idPesanan for this specific user
    const maxPesanan = await prisma.pesanan.findFirst({
      where: { idUser },
      orderBy: { idPesanan: "desc" },
    });
    const lastId = maxPesanan ? maxPesanan.idPesanan : null;
    const nextIdPesanan = generateNextId(lastId, "PSN", 4);

    const finalTotal = Math.max(0, calculatedTotal - potonganDiskon);
    const finalOngkir = ongkir !== undefined && ongkir !== null ? Number(ongkir) : 0;

    const orderDate = new Date();
    const deliveryDeadline = new Date(orderDate.getTime() + 1 * 24 * 60 * 60 * 1000);

    console.log(`[DEBUG_ORDER] idUser=${idUser}, kodeVoucher=${kodeVoucher}, potongan=${potonganDiskon}, total=${finalTotal}`);

    // Run inside database transaction to ensure atomicity
    await prisma.$transaction([
      // 1. Create the Pesanan record (with idDiskon if voucher used)
      prisma.pesanan.create({
        data: {
          idUser,
          idPesanan: nextIdPesanan,
          totalHarga: finalTotal,
          ongkir: finalOngkir,
          statusPesanan: "Diproses",
          statusPembayaran: "Belum Bayar",
          tanggalPesanan: orderDate,
          batasWaktuPembayaran: deliveryDeadline,
          ...(idDiskonDipakai && { idDiskon: idDiskonDipakai }),
        },
      }),
      // 2. Create the associated DetailPesanan records
      prisma.detailPesanan.createMany({
        data: detailsToCreate.map((d) => ({ ...d, idPesanan: nextIdPesanan })),
      }),
      // 3. Update the stock for each product
      ...items.map((item) =>
        prisma.produk.update({
          where: {
            idKategori_kodeProduk: {
              idKategori: item.idKategori,
              kodeProduk: item.kodeProduk,
            },
          },
          data: {
            stok: {
              decrement: Number(item.jumlah),
            },
          },
        }),
      ),
      // 4. Tandai voucher sebagai sudah dipakai (jika ada)
      ...(idDiskonDipakai
        ? [
            prisma.userDiskon.update({
              where: { idUser_idDiskon: { idUser, idDiskon: idDiskonDipakai } },
              data: { isUsed: true },
            }),
          ]
        : []),
    ]);

    // Post-transaction check: clamp stock at 0 and update statusStok if depleted
    await prisma.produk.updateMany({
      where: {
        stok: {
          lte: 0,
        },
      },
      data: {
        stok: 0,
        statusStok: "Habis",
      },
    });

    // Query the full order with details to return to the client
    const fullOrder = await prisma.pesanan.findUnique({
      where: {
        idUser_idPesanan: { idUser, idPesanan: nextIdPesanan },
      },
      include: {
        detailPesanan: {
          include: {
            produk: true,
          },
        },
      },
    });

    res.status(201).json({
      message: "Order successfully created",
      data: fullOrder,
    });
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// ======================== KERANJANG (CART) ===========================
// =====================================================================

// Helper: generate ID Keranjang
async function generateNextKeranjangId() {
  const last = await prisma.keranjang.findFirst({
    where: { idKeranjang: { startsWith: "KER" } },
    orderBy: { idKeranjang: "desc" },
  });
  return generateNextId(last ? last.idKeranjang : null, "KER", 4);
}

// GET /api/keranjang/:idUser — ambil semua item keranjang user
app.get("/api/keranjang/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;

    const keranjang = await prisma.keranjang.findUnique({
      where: { idUser },
      include: {
        detailKeranjang: {
          include: {
            produk: {
              include: { kategori: true },
            },
          },
        },
      },
    });

    if (!keranjang) {
      return res.json({ idKeranjang: null, items: [] });
    }

    const items = keranjang.detailKeranjang.map((d) => ({
      idKategori: d.idKategori,
      kodeProduk: d.kodeProduk,
      jumlah: d.jumlah,
      namaProduk: d.produk?.namaProduk || "",
      harga: Number(d.produk?.harga || 0),
      stok: d.produk?.stok || 0,
      kondisi: d.produk?.kondisi || "",
      namaKategori: d.produk?.kategori?.namaKategori || "",
      urlGambar: d.produk?.urlGambar || null,
    }));

    res.json({ idKeranjang: keranjang.idKeranjang, items });
  } catch (error) {
    next(error);
  }
});

// POST /api/keranjang/:idUser — tambah atau increment item di keranjang
app.post("/api/keranjang/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;
    const { idKategori, kodeProduk, jumlah = 1 } = req.body;

    if (!idKategori || !kodeProduk) {
      return res.status(400).json({ error: "idKategori dan kodeProduk wajib diisi" });
    }

    // Cek user ada
    const userExists = await prisma.user.findUnique({ where: { idUser } });
    if (!userExists) return res.status(404).json({ error: "User tidak ditemukan" });

    // Cek produk ada
    const produk = await prisma.produk.findUnique({
      where: { idKategori_kodeProduk: { idKategori, kodeProduk } },
    });
    if (!produk) return res.status(404).json({ error: "Produk tidak ditemukan" });

    // Cek atau buat keranjang user
    let keranjang = await prisma.keranjang.findUnique({ where: { idUser } });
    if (!keranjang) {
      const idKeranjang = await generateNextKeranjangId();
      keranjang = await prisma.keranjang.create({
        data: { idKeranjang, idUser },
      });
    }

    // Cek apakah item sudah ada di keranjang
    const existingDetail = await prisma.detailKeranjang.findUnique({
      where: {
        idKeranjang_idKategori_kodeProduk: {
          idKeranjang: keranjang.idKeranjang,
          idKategori,
          kodeProduk,
        },
      },
    });

    let newJumlah;
    if (existingDetail) {
      newJumlah = existingDetail.jumlah + Number(jumlah);
      if (newJumlah > produk.stok) {
        return res.status(400).json({
          error: `Stok terbatas! Hanya tersedia ${produk.stok} unit.`,
          maxStok: produk.stok,
        });
      }
      await prisma.detailKeranjang.update({
        where: {
          idKeranjang_idKategori_kodeProduk: {
            idKeranjang: keranjang.idKeranjang,
            idKategori,
            kodeProduk,
          },
        },
        data: { jumlah: newJumlah },
      });
    } else {
      newJumlah = Number(jumlah);
      if (newJumlah > produk.stok) {
        return res.status(400).json({
          error: `Stok terbatas! Hanya tersedia ${produk.stok} unit.`,
          maxStok: produk.stok,
        });
      }
      await prisma.detailKeranjang.create({
        data: {
          idKeranjang: keranjang.idKeranjang,
          idKategori,
          kodeProduk,
          jumlah: newJumlah,
        },
      });
    }

    res.status(201).json({ message: "Item berhasil ditambahkan ke keranjang", jumlah: newJumlah });
  } catch (error) {
    next(error);
  }
});

// PUT /api/keranjang/:idUser/:idKategori/:kodeProduk — update jumlah item
app.put("/api/keranjang/:idUser/:idKategori/:kodeProduk", async (req, res, next) => {
  try {
    const { idUser, idKategori, kodeProduk } = req.params;
    const { jumlah } = req.body;

    if (jumlah === undefined || jumlah === null) {
      return res.status(400).json({ error: "jumlah wajib diisi" });
    }

    const keranjang = await prisma.keranjang.findUnique({ where: { idUser } });
    if (!keranjang) return res.status(404).json({ error: "Keranjang tidak ditemukan" });

    const qty = Number(jumlah);

    // Jika jumlah <= 0 → hapus item
    if (qty <= 0) {
      await prisma.detailKeranjang.delete({
        where: {
          idKeranjang_idKategori_kodeProduk: {
            idKeranjang: keranjang.idKeranjang,
            idKategori,
            kodeProduk,
          },
        },
      });
      return res.json({ message: "Item dihapus dari keranjang" });
    }

    // Cek stok
    const produk = await prisma.produk.findUnique({
      where: { idKategori_kodeProduk: { idKategori, kodeProduk } },
    });
    if (produk && qty > produk.stok) {
      return res.status(400).json({
        error: `Stok terbatas! Hanya tersedia ${produk.stok} unit.`,
        maxStok: produk.stok,
      });
    }

    const updated = await prisma.detailKeranjang.update({
      where: {
        idKeranjang_idKategori_kodeProduk: {
          idKeranjang: keranjang.idKeranjang,
          idKategori,
          kodeProduk,
        },
      },
      data: { jumlah: qty },
    });

    res.json({ message: "Jumlah item diperbarui", jumlah: updated.jumlah });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/keranjang/:idUser/:idKategori/:kodeProduk — hapus satu item
app.delete("/api/keranjang/:idUser/:idKategori/:kodeProduk", async (req, res, next) => {
  try {
    const { idUser, idKategori, kodeProduk } = req.params;

    const keranjang = await prisma.keranjang.findUnique({ where: { idUser } });
    if (!keranjang) return res.status(404).json({ error: "Keranjang tidak ditemukan" });

    await prisma.detailKeranjang.delete({
      where: {
        idKeranjang_idKategori_kodeProduk: {
          idKeranjang: keranjang.idKeranjang,
          idKategori,
          kodeProduk,
        },
      },
    });

    res.json({ message: "Item berhasil dihapus dari keranjang" });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ error: "Item tidak ditemukan di keranjang" });
    }
    next(error);
  }
});

// DELETE /api/keranjang/:idUser — hapus seluruh keranjang (dipanggil setelah checkout)
app.delete("/api/keranjang/:idUser", async (req, res, next) => {
  try {
    const { idUser } = req.params;

    const keranjang = await prisma.keranjang.findUnique({ where: { idUser } });
    if (!keranjang) return res.json({ message: "Keranjang sudah kosong" });

    // Hapus semua detail dulu (karena ada FK), lalu hapus keranjang
    await prisma.detailKeranjang.deleteMany({
      where: { idKeranjang: keranjang.idKeranjang },
    });
    await prisma.keranjang.delete({
      where: { idUser },
    });

    res.json({ message: "Keranjang berhasil dikosongkan" });
  } catch (error) {
    next(error);
  }
});

// =====================================================================
// ======================== DISKON / VOUCHER ===========================
// =====================================================================

// Helper: generate ID Diskon otomatis
async function generateNextDiskonId() {
  const last = await prisma.diskon.findFirst({
    where: { idDiskon: { startsWith: "DSK" } },
    orderBy: { idDiskon: "desc" },
  });
  return generateNextId(last ? last.idDiskon : null, "DSK", 4);
}

// GET /api/admin/diskon — semua voucher (Admin)
app.get("/api/admin/diskon", async (req, res, next) => {
  try {
    const diskons = await prisma.diskon.findMany({
      include: {
        _count: {
          select: { userDiskon: true, pesanan: true },
        },
      },
      orderBy: { idDiskon: "asc" },
    });
    res.json(diskons);
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/diskon — buat voucher baru (Admin)
app.post("/api/admin/diskon", async (req, res, next) => {
  try {
    const { namaDiskon, kodeVoucher, tipeDiskon, nilaiDiskon } = req.body;

    if (!namaDiskon || !kodeVoucher) {
      return res.status(400).json({ error: "namaDiskon dan kodeVoucher wajib diisi" });
    }
    if (!["PERSEN", "NOMINAL"].includes(tipeDiskon || "PERSEN")) {
      return res.status(400).json({ error: "tipeDiskon harus PERSEN atau NOMINAL" });
    }

    // Cek kode duplikat
    const existing = await prisma.diskon.findUnique({ where: { kodeVoucher } });
    if (existing) {
      return res.status(409).json({ error: `Kode voucher '${kodeVoucher}' sudah digunakan` });
    }

    const idDiskon = await generateNextDiskonId();
    const diskon = await prisma.diskon.create({
      data: {
        idDiskon,
        namaDiskon,
        kodeVoucher: kodeVoucher.toUpperCase(),
        tipeDiskon: tipeDiskon || "PERSEN",
        nilaiDiskon: Number(nilaiDiskon ?? 10),
      },
    });

    res.status(201).json({ message: "Voucher berhasil dibuat", data: diskon });
  } catch (error) {
    next(error);
  }
});

// PUT /api/admin/diskon/:idDiskon — edit voucher (Admin)
app.put("/api/admin/diskon/:idDiskon", async (req, res, next) => {
  try {
    const { idDiskon } = req.params;
    const { namaDiskon, kodeVoucher, tipeDiskon, nilaiDiskon } = req.body;

    const existing = await prisma.diskon.findUnique({ where: { idDiskon } });
    if (!existing) {
      return res.status(404).json({ error: `Diskon dengan ID '${idDiskon}' tidak ditemukan` });
    }

    // Cek kode duplikat (kecuali dirinya sendiri)
    if (kodeVoucher && kodeVoucher.toUpperCase() !== existing.kodeVoucher) {
      const duplicate = await prisma.diskon.findUnique({ where: { kodeVoucher: kodeVoucher.toUpperCase() } });
      if (duplicate) {
        return res.status(409).json({ error: `Kode voucher '${kodeVoucher}' sudah digunakan` });
      }
    }

    const updated = await prisma.diskon.update({
      where: { idDiskon },
      data: {
        ...(namaDiskon && { namaDiskon }),
        ...(kodeVoucher && { kodeVoucher: kodeVoucher.toUpperCase() }),
        ...(tipeDiskon && { tipeDiskon }),
        ...(nilaiDiskon !== undefined && { nilaiDiskon: Number(nilaiDiskon) }),
      },
    });

    res.json({ message: "Voucher berhasil diupdate", data: updated });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/diskon/:idDiskon — hapus voucher (Admin)
app.delete("/api/admin/diskon/:idDiskon", async (req, res, next) => {
  try {
    const { idDiskon } = req.params;
    const existing = await prisma.diskon.findUnique({ where: { idDiskon } });
    if (!existing) {
      return res.status(404).json({ error: `Diskon dengan ID '${idDiskon}' tidak ditemukan` });
    }

    await prisma.diskon.delete({ where: { idDiskon } });
    res.json({ message: "Voucher berhasil dihapus" });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/diskon/:idDiskon/klaim/:idUser — admin bagikan voucher ke user tertentu
app.post("/api/admin/diskon/:idDiskon/klaim/:idUser", async (req, res, next) => {
  try {
    const { idDiskon, idUser } = req.params;

    const diskon = await prisma.diskon.findUnique({ where: { idDiskon } });
    if (!diskon) return res.status(404).json({ error: "Voucher tidak ditemukan" });

    const user = await prisma.user.findUnique({ where: { idUser } });
    if (!user) return res.status(404).json({ error: "User tidak ditemukan" });

    // Cek apakah user sudah punya voucher ini
    const alreadyOwns = await prisma.userDiskon.findUnique({
      where: { idUser_idDiskon: { idUser, idDiskon } },
    });
    if (alreadyOwns) {
      return res.status(409).json({ error: "User sudah memiliki voucher ini" });
    }

    const userDiskon = await prisma.userDiskon.create({
      data: { idUser, idDiskon },
    });

    res.status(201).json({ message: `Voucher berhasil diberikan ke ${user.namaUser}`, data: userDiskon });
  } catch (error) {
    next(error);
  }
});

// GET /api/user/:idUser/voucher — lihat daftar voucher milik user
app.get("/api/user/:idUser/voucher", async (req, res, next) => {
  try {
    const { idUser } = req.params;

    const vouchers = await prisma.userDiskon.findMany({
      where: { idUser },
      include: { diskon: true },
      orderBy: { tanggalKlaim: "desc" },
    });

    const result = vouchers.map((v) => ({
      idDiskon: v.idDiskon,
      isUsed: v.isUsed,
      tanggalKlaim: v.tanggalKlaim,
      namaDiskon: v.diskon.namaDiskon,
      kodeVoucher: v.diskon.kodeVoucher,
      tipeDiskon: v.diskon.tipeDiskon,
      nilaiDiskon: v.diskon.nilaiDiskon,
      isActive: !v.isUsed,
    }));

    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/user/voucher/klaim — user klaim voucher dengan kode voucher
app.post("/api/user/voucher/klaim", async (req, res, next) => {
  try {
    const { idUser, kodeVoucher } = req.body;
    if (!idUser || !kodeVoucher) {
      return res.status(400).json({ error: "idUser dan kodeVoucher wajib diisi" });
    }

    const user = await prisma.user.findUnique({ where: { idUser } });
    if (!user) return res.status(404).json({ error: "User tidak ditemukan" });

    const diskon = await prisma.diskon.findUnique({
      where: { kodeVoucher: kodeVoucher.toUpperCase() },
    });
    if (!diskon) return res.status(404).json({ error: "Kode voucher tidak ditemukan" });


    // Cek apakah user sudah punya
    const alreadyOwns = await prisma.userDiskon.findUnique({
      where: { idUser_idDiskon: { idUser, idDiskon: diskon.idDiskon } },
    });
    if (alreadyOwns) {
      return res.status(409).json({ error: "Kamu sudah memiliki voucher ini" });
    }

    const userDiskon = await prisma.userDiskon.create({
      data: { idUser, idDiskon: diskon.idDiskon },
      include: { diskon: true },
    });

    res.status(201).json({
      message: `Voucher '${diskon.namaDiskon}' berhasil diklaim!`,
      data: userDiskon,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/user/voucher/validasi — validasi kode voucher sebelum checkout
app.post("/api/user/voucher/validasi", async (req, res, next) => {
  try {
    const { idUser, kodeVoucher, totalBelanja } = req.body;
    if (!idUser || !kodeVoucher) {
      return res.status(400).json({ error: "idUser dan kodeVoucher wajib diisi" });
    }

    const diskon = await prisma.diskon.findUnique({
      where: { kodeVoucher: kodeVoucher.toUpperCase() },
    });
    if (!diskon) return res.status(404).json({ error: "Kode voucher tidak valid" });


    // Cek kepemilikan
    const userDiskon = await prisma.userDiskon.findUnique({
      where: { idUser_idDiskon: { idUser, idDiskon: diskon.idDiskon } },
    });
    if (!userDiskon) return res.status(403).json({ error: "Kamu tidak memiliki voucher ini" });
    if (userDiskon.isUsed) return res.status(400).json({ error: "Voucher sudah pernah dipakai" });

    // Hitung nilai potongan
    const total = Number(totalBelanja ?? 0);
    let potongan = 0;
    if (diskon.tipeDiskon === "PERSEN") {
      potongan = Math.round((total * Number(diskon.nilaiDiskon)) / 100);
    } else {
      potongan = Math.min(Number(diskon.nilaiDiskon), total);
    }

    res.json({
      valid: true,
      idDiskon: diskon.idDiskon,
      namaDiskon: diskon.namaDiskon,
      tipeDiskon: diskon.tipeDiskon,
      nilaiDiskon: diskon.nilaiDiskon,
      potongan,
      totalSetelahDiskon: Math.max(0, total - potongan),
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
