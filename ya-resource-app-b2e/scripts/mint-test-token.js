import 'dotenv/config';
import prisma from '../lib/prisma.js';
import { signToken } from '../lib/jwt.js';

async function main() {
  const discordId = process.argv[2];
  const user = discordId
    ? await prisma.user.findUnique({ where: { discordId } })
    : await prisma.user.findFirst();

  if (!user) {
    console.error('找不到使用者，請先透過 /auth/discord 登入至少一次。');
    process.exitCode = 1;
    return;
  }

  const token = signToken({ sub: user.id, discordId: user.discordId, username: user.username });
  console.log(token);
}

main().finally(() => prisma.$disconnect());
