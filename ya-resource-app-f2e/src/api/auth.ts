import { apiClient } from '@/lib/api-client'
import type { SuccessResponse, User } from '@/types/api'

const discordLoginUrl = `${import.meta.env.VITE_API_BASE_URL}/auth/discord`

async function getMe(): Promise<User> {
  const { data } = await apiClient.get<SuccessResponse<{ user: User }>>('/auth/me')
  return data.data.user
}

async function logout(): Promise<void> {
  await apiClient.get('/auth/logout')
}

export { discordLoginUrl, getMe, logout }
