import { useEffect, useRef, useState } from "react"

export function useCountUp(target: number, duration = 600): number {
  const [value, setValue] = useState(0)
  const displayedRef = useRef(0)

  useEffect(() => {
    const from = displayedRef.current
    if (from === target) return

    let frame: number

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      frame = requestAnimationFrame(() => {
        displayedRef.current = target
        setValue(target)
      })
      return () => cancelAnimationFrame(frame)
    }

    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = Math.round(from + (target - from) * eased)
      displayedRef.current = next
      setValue(next)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}
