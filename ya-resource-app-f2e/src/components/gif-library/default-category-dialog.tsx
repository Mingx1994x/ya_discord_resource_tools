import { CheckIcon, SettingsIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useSetDefaultCategory } from '@/hooks/api/use-categories'
import type { Category } from '@/types/api'

interface DefaultCategoryDialogProps {
  categories: Category[]
}

function DefaultCategoryDialog({ categories }: DefaultCategoryDialogProps) {
  const setDefaultCategory = useSetDefaultCategory()

  function handleSelect(category: Category) {
    setDefaultCategory.mutate(category.id, {
      onSuccess: () => {
        toast.success(`已將「${category.name}」設為預設分類`)
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : '設定預設分類失敗')
      },
    })
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon-sm" aria-label="設定預設分類">
          <SettingsIcon />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>設定預設分類</DialogTitle>
          <DialogDescription>
            新增或編輯 GIF 沒有指定分類時，會自動掛上這個分類。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1">
          {categories.map((category) => (
            <Button
              key={category.id}
              type="button"
              variant={category.isDefault ? 'secondary' : 'ghost'}
              className="w-full justify-between"
              disabled={category.isDefault || setDefaultCategory.isPending}
              onClick={() => handleSelect(category)}
            >
              {category.name}
              {category.isDefault && <CheckIcon />}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export { DefaultCategoryDialog }
