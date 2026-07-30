import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createGif, deleteGif, getGif, listGifs, updateGif } from '@/api/gifs'
import { queryKeys } from '@/api/query-keys'
import type { CreateGifBody, UpdateGifBody } from '@/types/api'

function useGifs(category?: string) {
  return useQuery({
    queryKey: queryKeys.gifs(category),
    queryFn: () => listGifs(category),
  })
}

function useGif(id: string) {
  return useQuery({
    queryKey: queryKeys.gif(id),
    queryFn: () => getGif(id),
    enabled: !!id,
  })
}

function useCreateGif() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: CreateGifBody) => createGif(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gifs'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories })
    },
  })
}

function useUpdateGif() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateGifBody }) => updateGif(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gifs'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.categories })
    },
  })
}

function useDeleteGif() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteGif(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gifs'] })
    },
  })
}

export { useGifs, useGif, useCreateGif, useUpdateGif, useDeleteGif }
