import {
  createBrowserRouter,
  Navigate,
  type RouteObject,
} from 'react-router-dom'
import { AdminLayout } from '@/layouts/AdminLayout'
import { LoginPage } from '@/pages/LoginPage'
import { GifLibraryPage } from '@/pages/admin/GifLibraryPage'
import { RequireAuth, RequireGuest } from '@/components/auth-guard'

const routes: RouteObject[] = [
  { path: '/', element: <Navigate to="/login" replace /> },
  {
    path: '/login',
    element: (
      <RequireGuest>
        <LoginPage />
      </RequireGuest>
    ),
  },
  {
    path: '/admin',
    element: (
      <RequireAuth>
        <AdminLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/gifs" replace /> },
      { path: 'gifs', element: <GifLibraryPage /> },
    ],
  },
]

const router = createBrowserRouter(routes)

export { router, routes }
