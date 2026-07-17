import { useState, useRef, useCallback, useEffect } from "react"
import { cn } from "@/lib/utils"

export function ResizableSplitPane({
  top,
  bottom,
  initialTopPercent = 40,
  minTopPercent = 20,
  maxTopPercent = 70,
}: {
  top: React.ReactNode
  bottom: React.ReactNode
  initialTopPercent?: number
  minTopPercent?: number
  maxTopPercent?: number
}) {
  const [topPercent, setTopPercent] = useState(initialTopPercent)
  const [isDragging, setIsDragging] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const isDraggingRef = useRef(false)

  const handleMouseDown = useCallback(() => {
    isDraggingRef.current = true
    setIsDragging(true)
    document.body.style.cursor = "row-resize"
    document.body.style.userSelect = "none"
  }, [])

  const handleMouseUp = useCallback(() => {
    isDraggingRef.current = false
    setIsDragging(false)
    document.body.style.cursor = ""
    document.body.style.userSelect = ""
  }, [])

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDraggingRef.current || !containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const y = e.clientY - rect.top
      const percent = (y / rect.height) * 100
      setTopPercent(Math.max(minTopPercent, Math.min(maxTopPercent, percent)))
    },
    [minTopPercent, maxTopPercent]
  )

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isDraggingRef.current || !containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const y = e.touches[0].clientY - rect.top
      const percent = (y / rect.height) * 100
      setTopPercent(Math.max(minTopPercent, Math.min(maxTopPercent, percent)))
    },
    [minTopPercent, maxTopPercent]
  )

  const handleTouchEnd = useCallback(() => {
    isDraggingRef.current = false
    document.body.style.cursor = ""
    document.body.style.userSelect = ""
  }, [])

  useEffect(() => {
    const onMove = (e: MouseEvent) => handleMouseMove(e)
    const onUp = () => handleMouseUp()
    const onTouchMove = (e: TouchEvent) => handleTouchMove(e)
    const onTouchEnd = () => handleTouchEnd()

    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    window.addEventListener("touchend", onTouchEnd)

    return () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onTouchEnd)
    }
  }, [handleMouseMove, handleMouseUp, handleTouchMove, handleTouchEnd])

  return (
    <div ref={containerRef} className="flex flex-col h-[calc(100vh-140px)] overflow-hidden rounded-xl border border-border bg-card">
      <div className="overflow-auto" style={{ height: `${topPercent}%` }}>
        {top}
      </div>

      <div
        className={cn(
          "flex h-2 shrink-0 cursor-row-resize items-center justify-center bg-border hover:bg-primary/30 transition-colors",
          isDragging && "bg-primary/50"
        )}
        onMouseDown={handleMouseDown}
        onTouchStart={handleMouseDown}
      >
        <div className="h-1 w-8 rounded-full bg-muted-foreground/40" />
      </div>

      <div className="overflow-auto flex-1" style={{ height: `${100 - topPercent}%` }}>
        {bottom}
      </div>
    </div>
  )
}
