import axios from 'axios'
import type { AxiosError } from 'axios'
import type { ErrorResponse, FailedResponse } from '@/types/api'

class ApiError extends Error {
  status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<FailedResponse | ErrorResponse>) => {
    const message = error.response?.data?.message ?? error.message
    return Promise.reject(new ApiError(message, error.response?.status))
  },
)

export { apiClient, ApiError }
