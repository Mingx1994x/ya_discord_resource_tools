import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useMe } from '@/hooks/api/use-auth'

function FullPageLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  )
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { data: user, isPending, isError } = useMe()

  if (isPending) {
    return <FullPageLoading />
  }

  if (isError || !user) {
    return <Navigate to="/login" replace />
  }

  return children
}

function RequireGuest({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useMe()

  if (isPending) {
    return <FullPageLoading />
  }

  if (user) {
    return <Navigate to="/admin/gifs" replace />
  }

  return children
}

export { RequireAuth, RequireGuest }
