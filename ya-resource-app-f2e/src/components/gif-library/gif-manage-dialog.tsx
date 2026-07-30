import { useState } from 'react'
import { EllipsisVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDeleteGif, useUpdateGif } from '@/hooks/api/use-gifs'
import type { Category, GifFavorite } from '@/types/api'

const UNCATEGORIZED_CATEGORY_NAME = '未分類'

interface GifManageDialogProps {
  favorite: GifFavorite
  categories: Category[]
}

function GifManageDialog({ favorite, categories }: GifManageDialogProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(favorite.gif.name)
  const [selectedNames, setSelectedNames] = useState<string[]>(() =>
    favorite.categories.map((category) => category.name),
  )
  const [newCategoryName, setNewCategoryName] = useState('')

  const updateGif = useUpdateGif()
  const deleteGif = useDeleteGif()

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) {
      setName(favorite.gif.name)
      setSelectedNames(favorite.categories.map((category) => category.name))
      setNewCategoryName('')
    }
  }

  function toggleCategory(categoryName: string, checked: boolean) {
    setSelectedNames((prev) => {
      if (!checked) return prev.filter((n) => n !== categoryName)
      if (categoryName === UNCATEGORIZED_CATEGORY_NAME) return [UNCATEGORIZED_CATEGORY_NAME]
      return Array.from(new Set([...prev.filter((n) => n !== UNCATEGORIZED_CATEGORY_NAME), categoryName]))
    })
  }

  function handleAddNewCategory() {
    const trimmed = newCategoryName.trim()
    if (!trimmed) return
    setNewCategoryName('')
    toggleCategory(trimmed, true)
  }

  function handleSave() {
    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error('名稱不可為空白')
      return
    }

    updateGif.mutate(
      { id: favorite.gifId, body: { name: trimmedName, categories: selectedNames } },
      {
        onSuccess: () => {
          toast.success('已更新 GIF')
          setOpen(false)
        },
        onError: (error) => {
          toast.error(error instanceof Error ? error.message : '更新失敗')
        },
      },
    )
  }

  function handleDelete() {
    deleteGif.mutate(favorite.gifId, {
      onSuccess: () => {
        toast.success('已刪除收藏')
        setOpen(false)
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : '刪除失敗')
      },
    })
  }

  const extraNames = selectedNames.filter(
    (selectedName) => !categories.some((category) => category.name === selectedName),
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon-sm" aria-label="管理 GIF">
          <EllipsisVerticalIcon />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>管理 GIF</DialogTitle>
          <DialogDescription>編輯名稱、調整分類，或刪除這支收藏。</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`gif-name-${favorite.id}`}>名稱</Label>
            <Input
              id={`gif-name-${favorite.id}`}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>分類</Label>
            <p className="text-xs text-muted-foreground">
              「{UNCATEGORIZED_CATEGORY_NAME}」與其他分類互斥，勾選其中一邊會自動取消另一邊。
            </p>
            <div className="flex max-h-40 flex-col gap-2 overflow-y-auto rounded-lg border p-2">
              {categories.map((category) => (
                <label key={category.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={selectedNames.includes(category.name)}
                    onCheckedChange={(checked) => toggleCategory(category.name, checked === true)}
                  />
                  {category.name}
                </label>
              ))}
              {extraNames.map((extraName) => (
                <label key={extraName} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked
                    onCheckedChange={(checked) => toggleCategory(extraName, checked === true)}
                  />
                  {extraName}（新增）
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="輸入新分類名稱"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    handleAddNewCategory()
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddNewCategory}>
                <PlusIcon />
                新增標籤
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" type="button">
                <Trash2Icon />
                刪除收藏
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>確定要刪除這支 GIF 收藏嗎？</AlertDialogTitle>
                <AlertDialogDescription>
                  刪除後無法復原，這支 GIF 會從你的收藏庫中移除。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} disabled={deleteGif.isPending}>
                  確定刪除
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button onClick={handleSave} disabled={updateGif.isPending}>
            儲存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { GifManageDialog }
