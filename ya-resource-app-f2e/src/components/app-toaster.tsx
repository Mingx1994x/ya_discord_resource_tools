import { Toaster } from '@/components/ui/sonner'
import { useTheme } from '@/hooks/use-theme'

function AppToaster() {
  const { theme } = useTheme()
  return <Toaster theme={theme} />
}

export { AppToaster }
