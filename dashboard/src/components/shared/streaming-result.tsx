import { useState, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

interface StreamingResultProps {
  text: string
  speed?: number // ms per character
  maxDuration?: number // ms cap for the full reveal
  onComplete?: () => void
  className?: string
}

export function StreamingResult({ text, speed = 8, maxDuration = 3500, onComplete, className }: StreamingResultProps) {
  const [displayed, setDisplayed] = useState("")
  const indexRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    indexRef.current = 0
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const interval = Math.min(speed, maxDuration / Math.max(text.length, 1))

    const tick = () => {
      indexRef.current = reduced ? text.length : indexRef.current + 1
      setDisplayed(text.slice(0, indexRef.current))
      if (indexRef.current < text.length) {
        timerRef.current = setTimeout(tick, interval)
      } else {
        onComplete?.()
      }
    }

    timerRef.current = setTimeout(tick, reduced ? 0 : interval)
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [text, speed, maxDuration, onComplete])

  return (
    <div className={cn("whitespace-pre-wrap leading-relaxed text-sm", className)}>
      {displayed}
      {displayed.length < text.length && (
        <span className="inline-block h-4 w-0.5 animate-pulse bg-primary align-middle" />
      )}
    </div>
  )
}
