import prisma from './prisma.js';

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
  });
}

export { upsertDiscordUser };
