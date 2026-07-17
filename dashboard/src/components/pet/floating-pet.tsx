"use client"

import { useRef, useEffect, useCallback, useState } from "react"
import { useLocation } from "react-router-dom"
import { motion, useMotionValue, animate } from "framer-motion"
import { usePet } from "@/hooks/use-pet"
import { Live2DCore, type Live2DCoreRef, type EmotionType } from "./live2d-core"
import { cn } from "@/lib/utils"

const PET_WIDTH = 340
const PET_HEIGHT = 440
const IDLE_BEFORE_WANDER_MS = 5000
const WANDER_PAUSE_MS = 3000
const DRAG_THRESHOLD = 6

const EMOTION_CYCLE: EmotionType[] = ["happy", "surprised", "sad"]

function clampToViewport(x: number, y: number) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1920
  const vh = typeof window !== "undefined" ? window.innerHeight : 1080
  return {
    x: Math.max(8, Math.min(vw - PET_WIDTH - 8, x)),
    y: Math.max(8, Math.min(vh - PET_HEIGHT - 8, y)),
  }
}

function getSafePosition(savedX: number | null, savedY: number | null) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1920
  const vh = typeof window !== "undefined" ? window.innerHeight : 1080
  const defX = vw - PET_WIDTH - 20
  const defY = vh - PET_HEIGHT - 20
  return clampToViewport(savedX ?? defX, savedY ?? defY)
}

function randomEdgePosition() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const margin = 20
  const edge = Math.floor(Math.random() * 4)
  switch (edge) {
    case 0:
      return { x: margin, y: Math.random() * (vh - PET_HEIGHT - margin * 2) + margin }
    case 1:
      return { x: vw - PET_WIDTH - margin, y: Math.random() * (vh - PET_HEIGHT - margin * 2) + margin }
    case 2:
      return { x: Math.random() * (vw - PET_WIDTH - margin * 2) + margin, y: margin }
    default:
      return { x: Math.random() * (vw - PET_WIDTH - margin * 2) + margin, y: vh - PET_HEIGHT - margin }
  }
}

export function FloatingPet() {
  const [pet, setPet] = usePet()
  const location = useLocation()
  const coreRef = useRef<Live2DCoreRef>(null)
  const [modelReady, setModelReady] = useState(false)
  const [modelError, setModelError] = useState<Error | null>(null)
  const handleLoad = useCallback(() => setModelReady(true), [])
  const handleError = useCallback((err: Error) => {
    console.error("[FloatingPet] Live2D load error:", err)
    setModelError(err)
  }, [])

  const safe = getSafePosition(pet.x, pet.y)
  const x = useMotionValue(safe.x)
  const y = useMotionValue(safe.y)

  const dragState = useRef({
    active: false,
    startX: 0,
    startY: 0,
    pointerX: 0,
    pointerY: 0,
    moved: false,
  })

  const wanderAnimRef = useRef<{ stop: () => void } | null>(null)
  const emotionIndexRef = useRef(0)
  const timersRef = useRef<{
    idle: ReturnType<typeof setTimeout> | null
    wanderPause: ReturnType<typeof setTimeout> | null
  }>({ idle: null, wanderPause: null })

  const scheduleWanderRef = useRef<() => void>(() => {})

  const isHidden = location.pathname === "/pet-companion" || !pet.enabled

  const stopWander = useCallback(() => {
    wanderAnimRef.current?.stop()
    wanderAnimRef.current = null
    if (timersRef.current.wanderPause) {
      clearTimeout(timersRef.current.wanderPause)
      timersRef.current.wanderPause = null
    }
  }, [])

  const scheduleWander = useCallback(() => {
    if (timersRef.current.idle) clearTimeout(timersRef.current.idle)
    if (!pet.wander) return
    timersRef.current.idle = setTimeout(() => {
      if (dragState.current.active) return
      const target = randomEdgePosition()
      const duration = (7 + Math.random() * 5) / pet.wanderSpeed

      const ax = animate(x, target.x, { duration, ease: "easeInOut" })
      const ay = animate(y, target.y, { duration, ease: "easeInOut" })

      wanderAnimRef.current = { stop: () => { ax.stop(); ay.stop() } }

      Promise.all([ax, ay]).then(() => {
        setPet({ x: target.x, y: target.y })
        timersRef.current.wanderPause = setTimeout(() => {
          scheduleWanderRef.current()
        }, WANDER_PAUSE_MS)
      })
    }, IDLE_BEFORE_WANDER_MS)
  }, [pet.wander, pet.wanderSpeed, setPet, x, y])

  useEffect(() => {
    scheduleWanderRef.current = scheduleWander
  })

  // Clamp position on window resize
  useEffect(() => {
    if (isHidden) return
    const onResize = () => {
      const c = clampToViewport(x.get(), y.get())
      x.set(c.x)
      y.set(c.y)
    }
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [isHidden, x, y])

  // Idle / wander lifecycle
  useEffect(() => {
    if (isHidden) return
    const t = timersRef.current
    scheduleWander()
    return () => {
      if (t.idle) clearTimeout(t.idle)
      if (t.wanderPause) clearTimeout(t.wanderPause)
      stopWander()
    }
  }, [isHidden, scheduleWander, stopWander])

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      stopWander()
      if (timersRef.current.idle) clearTimeout(timersRef.current.idle)
      if (timersRef.current.wanderPause) clearTimeout(timersRef.current.wanderPause)

      const el = e.currentTarget as HTMLElement
      el.setPointerCapture(e.pointerId)

      dragState.current = {
        active: true,
        startX: x.get(),
        startY: y.get(),
        pointerX: e.clientX,
        pointerY: e.clientY,
        moved: false,
      }
    },
    [stopWander, x, y]
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragState.current.active) return
      const dx = e.clientX - dragState.current.pointerX
      const dy = e.clientY - dragState.current.pointerY
      if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
        dragState.current.moved = true
      }
      const c = clampToViewport(dragState.current.startX + dx, dragState.current.startY + dy)
      x.set(c.x)
      y.set(c.y)
    },
    [x, y]
  )

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragState.current.active) return
      dragState.current.active = false
      const el = e.currentTarget as HTMLElement
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId)
      }

      const finalX = x.get()
      const finalY = y.get()
      setPet({ x: finalX, y: finalY })

      if (!dragState.current.moved) {
        const emotion = EMOTION_CYCLE[emotionIndexRef.current % EMOTION_CYCLE.length]
        emotionIndexRef.current += 1
        coreRef.current?.playTap()
        coreRef.current?.setEmotion(emotion, 2000)
      }

      scheduleWander()
    },
    [setPet, scheduleWander, x, y]
  )

  if (isHidden) return null

  return (
    <motion.div
      className={cn("fixed top-0 left-0 z-40 select-none outline-none")}
      style={{
        width: PET_WIDTH,
        height: PET_HEIGHT,
        x,
        y,
        WebkitTapHighlightColor: "transparent",
        outline: "none",
        touchAction: "none",
        pointerEvents: "auto",
        isolation: "isolate",
        backfaceVisibility: "hidden",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div className="relative h-full w-full cursor-grab active:cursor-grabbing pointer-events-auto">
        <Live2DCore
          ref={coreRef}
          width={PET_WIDTH}
          height={PET_HEIGHT}
          className="h-full w-full"
          onLoad={handleLoad}
          onError={handleError}
        />
        {!modelReady && !modelError && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
          </div>
        )}
        {modelError && (
          <div className="absolute inset-0 flex items-center justify-center p-2 text-center">
            <span className="text-[10px] text-destructive">Pet failed to load</span>
          </div>
        )}
      </div>
    </motion.div>
  )
}
