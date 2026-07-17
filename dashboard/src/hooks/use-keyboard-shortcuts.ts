import { useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"

export type RouteKey = "h" | "c" | "p" | "g" | "m" | "e" | "t" | "s"

export function useKeyboardShortcuts({
  onSearch,
  onRefresh
}: {
  onSearch?: () => void
  onRefresh?: () => void
} = {}) {
  const navigate = useNavigate()
  const sequenceRef = useRef<string | null>(null)
  const sequenceTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const routeMap: Record<RouteKey, string> = {
      h: "/",
      c: "/cases",
      p: "/prs",
      g: "/merged-prs",
      m: "/matrix",
      e: "/emails",
      t: "/pet-companion",
      s: "/settings"
    }

    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false
      return target.isContentEditable || target.closest("input, textarea, select, [contenteditable='true']") !== null
    }

    const clearSequence = () => {
      if (sequenceTimerRef.current) window.clearTimeout(sequenceTimerRef.current)
      sequenceRef.current = null
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const key = e.key.toLowerCase()

      if (key === "/") {
        e.preventDefault()
        onSearch?.()
        return
      }

      if (key === "r") {
        e.preventDefault()
        onRefresh?.()
        return
      }

      if (key === "g") {
        sequenceRef.current = "g"
        sequenceTimerRef.current = window.setTimeout(clearSequence, 1000)
        return
      }

      if (sequenceRef.current === "g" && key in routeMap) {
        e.preventDefault()
        navigate(routeMap[key as RouteKey])
        clearSequence()
        return
      }

      clearSequence()
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      clearSequence()
    }
  }, [navigate, onRefresh, onSearch])
}
