import { apiClient } from '@/lib/api-client'
import type { Category, SuccessResponse } from '@/types/api'

async function listCategories(): Promise<Category[]> {
  const { data } = await apiClient.get<SuccessResponse<{ categories: Category[] }>>('/categories')
  return data.data.categories
}

async function setDefaultCategory(id: string): Promise<Category> {
  const { data } = await apiClient.patch<SuccessResponse<{ category: Category }>>(
    `/categories/${id}/default`,
  )
  return data.data.category
}

export { listCategories, setDefaultCategory }
