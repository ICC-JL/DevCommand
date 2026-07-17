"use client"

import { memo, useEffect, useRef, useImperativeHandle, forwardRef } from "react"
import * as PIXI from "pixi.js"
import type { Live2DModel } from "pixi-live2d-display/cubism4"
import { cn } from "@/lib/utils"

const MODEL_URL = "/pets/hiyori/Hiyori.model3.json"
const CORE_URL = "/pets/live2dcubismcore.min.js"

const MOUTH_SPEED = 9
const MOUTH_MAX = 1
const EMOTION_FADE = 0.08

export type EmotionType = "happy" | "sad" | "surprised" | "neutral"

const EMOTIONS: Record<EmotionType, Record<string, number>> = {
  happy: { ParamMouthForm: 1, ParamEyeLSmile: 1, ParamEyeRSmile: 1, ParamCheek: 1 },
  sad: { ParamMouthForm: -0.8, ParamBrowLY: -0.7, ParamBrowRY: -0.7, ParamBrowLAngle: -0.5, ParamBrowRAngle: -0.5 },
  surprised: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamBrowLY: 1, ParamBrowRY: 1, ParamMouthOpenY: 0.4 },
  neutral: {},
}

const TAP_MOTIONS: { group: string; index: number }[] = [
  ...Array.from({ length: 9 }, (_, i) => ({ group: "Idle", index: i })),
  { group: "TapBody", index: 0 },
]

let corePromise: Promise<void> | null = null

function loadCubismCore(): Promise<void> {
  if ((window as unknown as { Live2DCubismCore?: unknown }).Live2DCubismCore) {
    return Promise.resolve()
  }
  corePromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = CORE_URL
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Failed to load Live2D Cubism Core"))
    document.head.appendChild(script)
  })
  return corePromise
}

export interface Live2DCoreRef {
  setTalking: (value: boolean) => void
  setEmotion: (type: EmotionType, holdMs?: number) => void
  playTap: () => void
  playMotion: (group: string, index?: number) => void
}

interface Live2DCoreProps {
  width: number
  height: number
  className?: string
  onLoad?: () => void
  onError?: (error: Error) => void
}

export const Live2DCore = memo(forwardRef<Live2DCoreRef, Live2DCoreProps>(
  function Live2DCore({ width, height, className, onLoad, onError }, ref) {
    const containerRef = useRef<HTMLDivElement>(null)
    const modelRef = useRef<Live2DModel | null>(null)
    const talkingRef = useRef(false)
    const emotionParamsRef = useRef<Record<string, number>>({})
    const emotionWeightRef = useRef(0)
    const emotionTargetWeightRef = useRef(0)
    const emotionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useImperativeHandle(ref, () => ({
      setTalking: (value: boolean) => {
        talkingRef.current = value
      },
      setEmotion: (type: EmotionType, holdMs?: number) => {
        if (emotionTimeoutRef.current) {
          clearTimeout(emotionTimeoutRef.current)
          emotionTimeoutRef.current = null
        }
        emotionParamsRef.current = EMOTIONS[type]
        emotionTargetWeightRef.current = type === "neutral" ? 0 : 1
        if (holdMs) {
          emotionTimeoutRef.current = setTimeout(() => {
            emotionParamsRef.current = EMOTIONS.neutral
            emotionTargetWeightRef.current = 0
            emotionTimeoutRef.current = null
          }, holdMs)
        }
      },
      playTap: () => {
        const model = modelRef.current
        if (!model) return
        const pick = TAP_MOTIONS[Math.floor(Math.random() * TAP_MOTIONS.length)]
        void model.motion(pick.group, pick.index)
      },
      playMotion: (group: string, index?: number) => {
        const model = modelRef.current
        if (!model) return
        void model.motion(group, index ?? 0)
      },
    }))

    useEffect(() => {
      const container = containerRef.current
      if (!container || width === 0 || height === 0) return

      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      canvas.className = "block w-full h-full"
      canvas.style.background = "transparent"
      canvas.style.backgroundColor = "transparent"
      canvas.style.touchAction = "none"
      canvas.style.outline = "none"
      canvas.style.border = "none"
      canvas.style.userSelect = "none"
      ;(canvas.style as unknown as Record<string, string>).webkitTapHighlightColor = "transparent"
      canvas.style.pointerEvents = "none"
      canvas.style.transform = "translateZ(0)"
      container.appendChild(canvas)

      let cancelled = false
      let app: PIXI.Application | null = null

      const onAfterMotionUpdate = () => {
        const model = modelRef.current
        if (!model) return
        const core = model.internalModel.coreModel as {
          setParameterValueById: (id: string, value: number, weight?: number) => void
        }
        if (talkingRef.current) {
          const t = performance.now() / 1000
          core.setParameterValueById("ParamMouthOpenY", (Math.sin(t * MOUTH_SPEED) * 0.5 + 0.5) * MOUTH_MAX)
        } else {
          core.setParameterValueById("ParamMouthOpenY", 0)
        }
        const w = emotionWeightRef.current + (emotionTargetWeightRef.current - emotionWeightRef.current) * EMOTION_FADE
        emotionWeightRef.current = w
        if (w > 0.001) {
          for (const [id, value] of Object.entries(emotionParamsRef.current)) {
            if (talkingRef.current && id === "ParamMouthOpenY") continue
            core.setParameterValueById(id, value, w)
          }
        }
      }

      async function setup() {
        try {
          await loadCubismCore()
          if (cancelled) return

          const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

          app = new PIXI.Application({
            view: canvas,
            backgroundAlpha: 0,
            backgroundColor: 0x000000,
            width,
            height,
            resolution: 1,
            autoDensity: false,
          })

          const { Live2DModel: Live2DModelClass } = await import("pixi-live2d-display/cubism4")
          Live2DModelClass.registerTicker(PIXI.Ticker)
          if (cancelled) {
            modelRef.current?.destroy({ children: true })
            return
          }

          const model = await Live2DModelClass.from(MODEL_URL, { autoInteract: false })
          if (cancelled) {
            model.destroy({ children: true })
            return
          }

          const scale = Math.min((width - 32) / model.width, (height - 32) / model.height)
          model.scale.set(scale)
          model.anchor.set(0.5, 0.5)
          model.x = width / 2
          model.y = height / 2
          app.stage.addChild(model)
          modelRef.current = model
          model.internalModel.on("afterMotionUpdate", onAfterMotionUpdate)

          if (reduceMotion) {
            app.stop()
          }

          onLoad?.()
        } catch (err) {
          if (!cancelled) {
            const error = err instanceof Error ? err : new Error(String(err))
            onError?.(error)
          }
        }
      }

      requestAnimationFrame(() => {
        if (!cancelled) setup()
      })

      return () => {
        cancelled = true
        if (emotionTimeoutRef.current) {
          clearTimeout(emotionTimeoutRef.current)
          emotionTimeoutRef.current = null
        }
        const model = modelRef.current
        if (model) {
          model.internalModel.off("afterMotionUpdate", onAfterMotionUpdate)
        }
        modelRef.current = null
        if (app) {
          app.destroy(false, { children: true })
          app = null
        }
        if (canvas.parentNode) {
          canvas.parentNode.removeChild(canvas)
        }
      }
    }, [width, height, onLoad, onError])

    useEffect(() => {
      let raf = 0
      let mx = window.innerWidth / 2
      let my = window.innerHeight / 2
      const apply = () => {
        raf = 0
        const model = modelRef.current
        const canvas = containerRef.current?.querySelector("canvas")
        if (!model || !canvas) return
        const rect = canvas.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) return
        const scaleX = canvas.width / rect.width
        const scaleY = canvas.height / rect.height
        model.focus((mx - rect.left) * scaleX, (my - rect.top) * scaleY)
      }
      const onMove = (e: MouseEvent) => {
        mx = e.clientX
        my = e.clientY
        if (!raf) raf = requestAnimationFrame(apply)
      }
      window.addEventListener("mousemove", onMove, { passive: true })
      return () => {
        window.removeEventListener("mousemove", onMove)
        if (raf) cancelAnimationFrame(raf)
      }
    }, [])

    return (
      <div
        ref={containerRef}
        className={cn("block", className)}
        style={{ isolation: "isolate" }}
      />
    )
  }
))
