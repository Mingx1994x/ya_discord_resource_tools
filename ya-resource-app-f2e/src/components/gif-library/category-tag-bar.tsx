import { PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DefaultCategoryDialog } from './default-category-dialog'
import type { Category } from '@/types/api'

interface CategoryTagBarProps {
  categories: Category[]
  selectedCategory: string | undefined
  onSelect: (category: string | undefined) => void
}

function handleCreateCategory() {
  toast.info('分類建立功能尚未串接後端 API', {
    description: '後端目前只能透過建立/編輯 GIF 時「順便」建立分類，尚無獨立的 POST /categories',
  })
}

// 按鈕視覺層級：已選擇 > 預設分類 > 全部 > 其他未選擇的分類
function getTagButtonVariant(isSelected: boolean, tier: 'defaultCategory' | 'all' | 'category') {
  if (isSelected) return 'default'
  if (tier === 'defaultCategory') return 'secondary'
  if (tier === 'all') return 'outline'
  return 'ghost'
}

function CategoryTagBar({ categories, selectedCategory, onSelect }: CategoryTagBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={getTagButtonVariant(selectedCategory === undefined, 'all')}
        size="sm"
        onClick={() => onSelect(undefined)}
      >
        全部
      </Button>
      {categories.map((category) => (
        <Button
          key={category.id}
          variant={getTagButtonVariant(
            selectedCategory === category.name,
            category.isDefault ? 'defaultCategory' : 'category',
          )}
          size="sm"
          onClick={() => onSelect(category.name)}
        >
          {category.name}
        </Button>
      ))}
      <Button
        variant="outline"
        size="icon-sm"
        onClick={handleCreateCategory}
        aria-label="新增分類"
      >
        <PlusIcon />
      </Button>
      <DefaultCategoryDialog categories={categories} />
    </div>
  )
}

export { CategoryTagBar }
