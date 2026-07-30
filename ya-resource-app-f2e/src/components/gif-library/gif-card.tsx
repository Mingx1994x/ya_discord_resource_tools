import { CopyIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { GifManageDialog } from './gif-manage-dialog'
import type { Category, GifFavorite } from '@/types/api'

interface GifCardProps {
  favorite: GifFavorite
  categories: Category[]
  activeCategory?: string
}

function GifCard({ favorite, categories, activeCategory }: GifCardProps) {
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(favorite.gif.gifUrl)
      toast.success('已複製連結')
    } catch {
      toast.error('複製失敗，瀏覽器不支援剪貼簿存取')
    }
  }

  return (
    <Card>
      <img
        src={favorite.gif.gifUrl}
        alt={favorite.gif.name}
        className="aspect-video w-full object-cover"
        loading="lazy"
      />
      <CardContent className="flex flex-col gap-2">
        <CardTitle className="truncate">{favorite.gif.name}</CardTitle>
        {favorite.categories.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {favorite.categories.map((category) => (
              <Badge
                key={category.id}
                variant="secondary"
                className={cn(category.name === activeCategory && 'ring-2 ring-primary')}
              >
                {category.name}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="icon-sm" aria-label="複製連結" onClick={handleCopy}>
          <CopyIcon />
        </Button>
        <GifManageDialog favorite={favorite} categories={categories} />
      </CardFooter>
    </Card>
  )
}

export { GifCard }
