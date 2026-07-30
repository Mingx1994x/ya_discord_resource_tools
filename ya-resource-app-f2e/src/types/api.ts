interface User {
  id: string
  discordId: string
  username: string
  discriminator: string | null
  globalName: string | null
  avatar: string | null
  email: string | null
  role: string
  createdAt: string
  updatedAt: string
}

interface Gif {
  id: string
  name: string
  gifUrl: string
  isPublished: boolean
  isBlocked: boolean
  creatorId: string
  createdAt: string
  updatedAt: string
}

interface Category {
  id: string
  name: string
  userId: string
  isDefault: boolean
  createdAt: string
}

interface GifFavorite {
  id: string
  userId: string
  gifId: string
  addedAt: string
  gif: Gif
  categories: Category[]
}

interface CreateGifBody {
  name: string
  gifUrl: string
  categories?: string[]
}

interface UpdateGifBody {
  name?: string
  gifUrl?: string
  isPublished?: boolean
  categories?: string[]
}

interface SuccessResponse<T> {
  status: 'success'
  data: T
}

interface FailedResponse {
  status: 'failed'
  message: string
}

interface ErrorResponse {
  status: 'error'
  message: string
}

export type {
  User,
  Gif,
  Category,
  GifFavorite,
  CreateGifBody,
  UpdateGifBody,
  SuccessResponse,
  FailedResponse,
  ErrorResponse,
}
