const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    select: {
      idUser: true,
      namaUser: true,
      email: true,
      role: true
    }
  });
  console.log("USERS:", JSON.stringify(users, null, 2));
}

main().finally(() => prisma.$disconnect());
