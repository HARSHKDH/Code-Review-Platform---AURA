import { prisma } from './src/lib/prisma';
async function main() {
  await prisma.user.updateMany({ data: { isVerified: true } });
  console.log('All users verified!');
}
main().finally(() => prisma.$disconnect());
