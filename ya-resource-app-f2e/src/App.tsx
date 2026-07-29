import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './layouts/AdminLayout'
import { LoginPage } from './pages/LoginPage'
import { GifLibraryPage } from './pages/admin/GifLibraryPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="/admin/gifs" replace />} />
        <Route path="gifs" element={<GifLibraryPage />} />
      </Route>
    </Routes>
  )
}

export default App
