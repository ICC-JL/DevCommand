import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { getMe, login as loginApi, logout as logoutApi, type MeResponse } from "@/lib/api-client"
import { ApiError } from "@/lib/api-client"

interface AuthContextValue {
  user: MeResponse | null
  loading: boolean
  login: (email: string, password: string, rememberMe?: boolean) => Promise<MeResponse>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const me = await getMe()
      setUser(me)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null)
      } else {
        setUser(null)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const login = useCallback(async (email: string, password: string, rememberMe = true) => {
    const me = await loginApi(email, password, rememberMe)
    setUser(me)
    return me
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutApi()
    } finally {
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}

export function hasRole(roles: string[] | undefined, role: string): boolean {
  return roles?.includes(role) ?? false
}

export function isLead(roles: string[] | undefined): boolean {
  return hasRole(roles, "Lead")
}

export function isDevOrLead(roles: string[] | undefined): boolean {
  return hasRole(roles, "Lead") || hasRole(roles, "Dev")
}
