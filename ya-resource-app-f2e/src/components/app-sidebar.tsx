import { ImageIcon, LayoutDashboard, LogOut } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useLogout, useMe } from '@/hooks/api/use-auth'
import { getDiscordAvatarUrl } from '@/lib/discord'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

function AppSidebar() {
  const navigate = useNavigate()
  const { data: user, isLoading: isMeLoading } = useMe()
  const logoutMutation = useLogout()

  function handleLogout() {
    logoutMutation.mutate(undefined, {
      onSuccess: () => navigate('/login'),
    })
  }

  const displayName = user ? (user.globalName ?? user.username) : undefined

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex h-8 items-center px-2 text-sm font-semibold group-data-[collapsible=icon]:justify-center">
          <LayoutDashboard className="hidden size-4 group-data-[collapsible=icon]:block" />
          <span className="group-data-[collapsible=icon]:hidden">
            後台管理
          </span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>管理項目</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="GIF 收藏庫">
                  <NavLink to="/admin/gifs">
                    <ImageIcon />
                    <span>GIF 收藏庫</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          {isMeLoading && (
            <SidebarMenuItem>
              <div className="flex h-12 items-center gap-2 px-2">
                <Skeleton className="size-6 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-20 group-data-[collapsible=icon]:hidden" />
              </div>
            </SidebarMenuItem>
          )}
          {user && (
            <SidebarMenuItem>
              <SidebarMenuButton
                size="lg"
                tooltip={displayName}
                className="cursor-default hover:bg-transparent"
              >
                <Avatar size="sm">
                  <AvatarImage src={getDiscordAvatarUrl(user)} alt={displayName} />
                  <AvatarFallback>{displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="truncate group-data-[collapsible=icon]:hidden">
                  {displayName}
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="登出"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
            >
              <LogOut />
              <span>登出</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}

export { AppSidebar }
