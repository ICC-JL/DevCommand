import { Search, RefreshCw, LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NotificationDropdown } from "./notification-dropdown"
import { ThemeToggle } from "./theme-toggle"
import { LiveDot } from "@/components/shared/status-badge"
import { useLocation } from "react-router-dom"
import { useAuth } from "@/hooks/use-auth"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface TopBarProps {
  onSearchOpen: () => void
  onRefresh?: () => void
  refreshing?: boolean
}

export function TopBar({ onSearchOpen, onRefresh, refreshing }: TopBarProps) {
  const location = useLocation()
  const { user, logout } = useAuth()

  const titles: Record<string, string> = {
    "/": "Dashboard Hub",
    "/cases": "Cases & CMS",
    "/prs": "Pull Requests",
    "/merged-prs": "Merged PRs",
    "/ai-review": "AI Code Review",
    "/matrix": "Client Matrix",
    "/emails": "Outlook",
    "/pet-companion": "Pet Companion",
    "/settings": "Settings",
    "/users": "User Management"
  }

  const initials = (user?.displayName ?? user?.email ?? "?")
    .trim()
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?"

  const handleLogout = async () => {
    try {
      await logout()
    } catch (err) {
      console.error("Logout failed:", err)
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/80 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-4">
        <h1 className="hidden font-heading text-lg font-semibold text-foreground md:block">{titles[location.pathname] || "Dashboard"}</h1>
      </div>

      <div className="flex flex-1 items-center justify-end gap-3">
        <Button
          variant="outline"
          className="hidden h-9 w-64 items-center justify-between gap-2 rounded-full bg-card px-3 text-sm text-muted-foreground shadow-sm hover:bg-muted lg:flex"
          onClick={onSearchOpen}
        >
          <div className="flex items-center gap-2">
            <div className="[&_svg]:size-4">
              <Search />
            </div>
            <span>Search...</span>
          </div>
          <kbd className="hidden rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">/</kbd>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden [&_svg]:size-5"
          onClick={onSearchOpen}
        >
          <Search />
        </Button>

        <div className="hidden items-center gap-2 sm:flex">
          <LiveDot status="healthy" showLabel />
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="[&_svg]:size-5"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RefreshCw className={refreshing ? "animate-spin" : undefined} />
        </Button>

        <NotificationDropdown />
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="ghost" size="icon" className="rounded-full [&_svg]:size-5">
                <div className="flex size-7 items-center justify-center rounded-full bg-moss/20 text-xs font-bold text-moss">
                  {initials}
                </div>
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{user?.displayName ?? user?.email}</span>
                  <span className="text-xs text-muted-foreground">{user?.roles.join(", ")}</span>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="size-4" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
