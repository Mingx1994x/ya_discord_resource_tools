import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMe, logout } from '@/api/auth'
import { queryKeys } from '@/api/query-keys'

function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: getMe,
    retry: false,
  })
}

function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.me })
    },
  })
}

export { useMe, useLogout }
