import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listCategories, setDefaultCategory } from '@/api/categories'
import { queryKeys } from '@/api/query-keys'

function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: listCategories,
  })
}

function useSetDefaultCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => setDefaultCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories })
    },
  })
}

export { useCategories, useSetDefaultCategory }
