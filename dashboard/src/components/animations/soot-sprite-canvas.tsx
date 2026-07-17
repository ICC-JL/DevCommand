import { useEffect, useRef } from "react"

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  opacity: number
  phase: number
}

export function SootSpriteCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<Particle[]>([])
  const mouseRef = useRef({ x: -1000, y: -1000 })
  const rafRef = useRef<number>(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const isReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener("resize", resize, { passive: true })

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener("mousemove", handleMouseMove, { passive: true })

    const root = document.documentElement
    const isMidnightInit = root.classList.contains("midnight")
    const count = isReducedMotion ? 0 : isMidnightInit ? 40 : 28
    if (particlesRef.current.length === 0) {
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          size: Math.random() * (isMidnightInit ? 3.0 : 2.5) + 1.5,
          opacity: Math.random() * (isMidnightInit ? 0.35 : 0.22) + (isMidnightInit ? 0.18 : 0.08),
          phase: Math.random() * Math.PI * 2
        })
      }
    }

    let lastTime = performance.now()

    const animate = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.05)
      lastTime = time

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const root = document.documentElement
      const isDark = root.classList.contains("dark")
      const isMidnight = root.classList.contains("midnight")
      const baseColor = isDark ? 247 : 61

      // Midnight uses violet-tinted particles; light/dark use warm/cool neutrals
      const glowR = isMidnight ? 139 : isDark ? 247 : 61
      const glowG = isMidnight ? 92  : isDark ? 244 : 61
      const glowB = isMidnight ? 246 : isDark ? 236 : 71
      const eyeAlpha = isDark || isMidnight ? 0.7 : 0.9

      for (const p of particlesRef.current) {
        p.phase += dt * 0.8
        p.vx += Math.sin(p.phase) * 0.008
        p.vy += Math.cos(p.phase * 1.3) * 0.008

        // gentle mouse repulsion
        const dx = p.x - mouseRef.current.x
        const dy = p.y - mouseRef.current.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < 120) {
          const force = (120 - dist) / 120
          p.vx += (dx / dist) * force * 0.15
          p.vy += (dy / dist) * force * 0.15
        }

        // friction
        p.vx *= 0.99
        p.vy *= 0.99

        p.x += p.vx
        p.y += p.vy

        // wrap around
        if (p.x < -20) p.x = canvas.width + 20
        if (p.x > canvas.width + 20) p.x = -20
        if (p.y < -20) p.y = canvas.height + 20
        if (p.y > canvas.height + 20) p.y = -20

        // draw soot sprite with outer glow aura
        const glowIntensity = 0.7 + Math.sin(p.phase * 0.5) * 0.25

        const glowRadius = p.size * (isMidnight ? 8 : 5)
        const glowGradient = ctx.createRadialGradient(p.x, p.y, p.size, p.x, p.y, glowRadius)
        const glowOpacity = isMidnight
          ? p.opacity * 0.95 * glowIntensity
          : isDark
            ? p.opacity * 0.55 * glowIntensity
            : p.opacity * 0.35 * glowIntensity
        glowGradient.addColorStop(0, `rgba(${glowR}, ${glowG}, ${glowB}, ${glowOpacity})`)
        glowGradient.addColorStop(1, "rgba(0,0,0,0)")
        ctx.beginPath()
        ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2)
        ctx.fillStyle = glowGradient
        ctx.fill()

        // core with soft shadow glow
        ctx.shadowBlur = p.size * (isMidnight ? 7 : 4) * glowIntensity
        ctx.shadowColor = `rgba(${glowR}, ${glowG}, ${glowB}, ${p.opacity * (isMidnight ? 1.0 : isDark ? 0.65 : 0.4) * glowIntensity})`

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        const coreOpacity = isMidnight ? Math.min(p.opacity * 2.2, 0.9) : p.opacity
        ctx.fillStyle = `rgba(${baseColor}, ${baseColor}, ${baseColor + (isDark ? 0 : 10)}, ${coreOpacity})`
        ctx.fill()

        ctx.shadowBlur = 0

        // fuzzy inner halo
        const gradient = ctx.createRadialGradient(p.x, p.y, p.size * 0.5, p.x, p.y, p.size * (isMidnight ? 3.5 : 2.5))
        gradient.addColorStop(0, `rgba(${glowR}, ${glowG}, ${glowB}, ${p.opacity * (isMidnight ? 0.65 : 0.35)})`)
        gradient.addColorStop(1, "rgba(0,0,0,0)")
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * 2.5, 0, Math.PI * 2)
        ctx.fillStyle = gradient
        ctx.fill()

        // tiny eyes
        if (p.size >= 2) {
          ctx.fillStyle = `rgba(${glowR}, ${glowG}, ${glowB}, ${eyeAlpha})`
          ctx.beginPath()
          ctx.arc(p.x - p.size * 0.35, p.y - p.size * 0.15, p.size * 0.22, 0, Math.PI * 2)
          ctx.arc(p.x + p.size * 0.35, p.y - p.size * 0.15, p.size * 0.22, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      rafRef.current = requestAnimationFrame(animate)
    }

    if (!isReducedMotion) {
      rafRef.current = requestAnimationFrame(animate)
    }

    return () => {
      window.removeEventListener("resize", resize)
      window.removeEventListener("mousemove", handleMouseMove)
      cancelAnimationFrame(rafRef.current)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-50"
    />
  )
}
