import { useSearchParams } from 'react-router-dom'
import { ImageOffIcon, TriangleAlertIcon } from 'lucide-react'
import { CategoryTagBar } from '@/components/gif-library/category-tag-bar'
import { GifCard } from '@/components/gif-library/gif-card'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCategories } from '@/hooks/api/use-categories'
import { useGifs } from '@/hooks/api/use-gifs'

function GifLibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedCategory = searchParams.get('category') || undefined

  function handleSelectCategory(category: string | undefined) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (category) {
        next.set('category', category)
      } else {
        next.delete('category')
      }
      return next
    })
  }

  const categoriesQuery = useCategories()
  const gifsQuery = useGifs(selectedCategory)

  const categories = categoriesQuery.data ?? []
  const favorites = gifsQuery.data ?? []

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">GIF 收藏庫</h2>
        <p className="text-sm text-muted-foreground">管理你收藏的 GIF 與分類。</p>
      </div>

      <CategoryTagBar
        categories={categories}
        selectedCategory={selectedCategory}
        onSelect={handleSelectCategory}
      />

      {gifsQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="aspect-square w-full" />
          ))}
        </div>
      ) : gifsQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
            <TriangleAlertIcon className="size-8" />
            <p className="text-sm">
              {gifsQuery.error instanceof Error ? gifsQuery.error.message : '載入 GIF 收藏庫失敗'}
            </p>
          </CardContent>
        </Card>
      ) : favorites.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
            <ImageOffIcon className="size-8" />
            <p className="text-sm">
              {selectedCategory ? '這個分類還沒有 GIF。' : '這裡還沒有收藏的 GIF。'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((favorite) => (
            <GifCard
              key={favorite.id}
              favorite={favorite}
              categories={categories}
              activeCategory={selectedCategory}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export { GifLibraryPage }
