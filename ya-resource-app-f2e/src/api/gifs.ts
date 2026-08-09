import { apiClient } from '@/lib/api-client'
import type { CreateGifBody, GifFavorite, SuccessResponse, UpdateGifBody } from '@/types/api'

async function listGifs(category?: string): Promise<GifFavorite[]> {
  const { data } = await apiClient.get<SuccessResponse<{ favorites: GifFavorite[] }>>('/gifs', {
    params: category ? { category } : undefined,
  })
  return data.data.favorites
}

async function getGif(id: string): Promise<GifFavorite> {
  const { data } = await apiClient.get<SuccessResponse<{ favorite: GifFavorite }>>(`/gifs/${id}`)
  return data.data.favorite
}

async function createGif(body: CreateGifBody): Promise<GifFavorite> {
  const { data } = await apiClient.post<SuccessResponse<{ favorite: GifFavorite }>>('/gifs', body)
  return data.data.favorite
}

async function updateGif(id: string, body: UpdateGifBody): Promise<GifFavorite> {
  const { data } = await apiClient.patch<SuccessResponse<{ favorite: GifFavorite }>>(
    `/gifs/${id}`,
    body,
  )
  return data.data.favorite
}

async function deleteGif(id: string): Promise<void> {
  await apiClient.delete(`/gifs/${id}`)
}

export { listGifs, getGif, createGif, updateGif, deleteGif }
