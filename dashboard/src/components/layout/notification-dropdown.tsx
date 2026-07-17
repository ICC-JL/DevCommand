import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { useNotifications } from "@/hooks/use-notifications"
import { cn } from "@/lib/utils"
import { formatRelative, type NotificationType } from "@/lib/mock-data"

function typeIcon(type: NotificationType) {
  switch (type) {
    case "success":
      return "bg-emerald/15 text-emerald"
    case "warning":
      return "bg-amber/15 text-amber"
    case "error":
      return "bg-rose/15 text-rose"
    default:
      return "bg-secondary text-secondary-foreground"
  }
}

export function NotificationDropdown() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="relative [&_svg]:size-5">
            <Bell />
            {unreadCount > 0 && (
              <span
                key={unreadCount}
                className="animate-pop-in absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-bold text-terracotta-foreground"
              >
                {unreadCount}
              </span>
            )}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span>Notifications</span>
            {unreadCount > 0 && (
              <Button variant="ghost" size="xs" onClick={markAllAsRead}>
                Mark all read
              </Button>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup className="max-h-72 overflow-y-auto">
          {notifications.length === 0 ? (
            <DropdownMenuItem disabled>No notifications</DropdownMenuItem>
          ) : (
            notifications.map((n) => (
              <DropdownMenuItem
                key={n.id}
                onClick={() => markAsRead(n.id)}
                className={cn("flex flex-col items-start gap-1 py-2", !n.read && "bg-secondary/50")}
              >
                <div className="flex w-full items-start gap-2">
                  <Badge variant="outline" className={typeIcon(n.type)}>
                    {n.type}
                  </Badge>
                  <span className="ml-auto text-xs text-muted-foreground">{formatRelative(n.timestamp)}</span>
                </div>
                <p className="text-sm leading-snug text-foreground">{n.message}</p>
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
