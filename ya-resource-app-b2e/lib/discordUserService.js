import prisma from './prisma.js';
import { DEFAULT_CATEGORY_NAME } from './constants.js';

function upsertDiscordUser(profile) {
  const userData = {
    discordId: profile.id,
    username: profile.username,
    discriminator: profile.discriminator || null,
    globalName: profile.global_name || null,
    avatar: profile.avatar || null,
    email: profile.email || null
  };

  return prisma.user.upsert({
    where: { discordId: profile.id },
    update: userData,
    create: userData
  }).then(function (user) {
    return prisma.category.upsert({
      where: { userId_name: { userId: user.id, name: DEFAULT_CATEGORY_NAME } },
      update: {},
      create: { userId: user.id, name: DEFAULT_CATEGORY_NAME }
    }).then(function () {
      return prisma.category.findFirst({ where: { userId: user.id, isDefault: true } });
    }).then(function (existingDefault) {
      if (existingDefault) return user;

      // 使用者目前沒有任何預設分類（第一次登入、或欄位剛新增時的既有使用者），
      // 把「未分類」設為預設，之後使用者可以透過 PATCH /categories/:id/default 改成別的分類。
      return prisma.category.update({
        where: { userId_name: { userId: user.id, name: DEFAULT_CATEGORY_NAME } },
        data: { isDefault: true }
      }).then(function () {
        return user;
      });
    });
  });
}

export { upsertDiscordUser };
