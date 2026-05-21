require('dotenv').config();
const { prisma } = require('./dist/lib/prisma.js');
async function main() {
  await prisma.user.updateMany({ data: { isVerified: true } });
  console.log('All users verified!');
}
main().finally(() => prisma.$disconnect());
