import type { User } from '@/types/api'

function getDiscordAvatarUrl(user: Pick<User, 'discordId' | 'avatar'>): string | undefined {
  if (!user.avatar) return undefined
  return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`
}

export { getDiscordAvatarUrl }
