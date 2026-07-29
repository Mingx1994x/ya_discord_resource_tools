import { ImageOffIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

function GifLibraryPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">GIF 收藏庫</h2>
        <p className="text-sm text-muted-foreground">
          管理你收藏的 GIF 與分類。
        </p>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
          <ImageOffIcon className="size-8" />
          <p className="text-sm">尚未串接 API，這裡之後會顯示你的 GIF 收藏。</p>
        </CardContent>
      </Card>
    </div>
  )
}

export { GifLibraryPage }
