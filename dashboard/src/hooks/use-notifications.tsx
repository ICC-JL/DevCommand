import { createContext, useCallback, useContext, useMemo, useState } from "react"
import { notifications as initialNotifications, type Notification } from "@/lib/mock-data"

interface NotificationsContextValue {
  notifications: Notification[]
  unreadCount: number
  markAsRead: (id: string) => void
  markAllAsRead: () => void
  pushNotification: (notif: Omit<Notification, "id" | "timestamp" | "read">) => void
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState(initialNotifications)

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
  }, [])

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  const pushNotification = useCallback((notif: Omit<Notification, "id" | "timestamp" | "read">) => {
    setNotifications((prev) => [
      { ...notif, id: crypto.randomUUID(), timestamp: new Date(), read: false },
      ...prev,
    ])
  }, [])

  const value = useMemo(
    () => ({ notifications, unreadCount, markAsRead, markAllAsRead, pushNotification }),
    [notifications, unreadCount, markAsRead, markAllAsRead, pushNotification]
  )

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (!context) {
    throw new Error("useNotifications must be used within NotificationsProvider")
  }
  return context
}
