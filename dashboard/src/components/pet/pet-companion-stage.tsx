"use client"

import { forwardRef, memo, useCallback, useImperativeHandle, useRef } from "react"
import { cn } from "@/lib/utils"
import { speak } from "@/lib/speech"
import { Live2DCore, type Live2DCoreRef } from "./live2d-core"

export interface PetCompanionStageRef {
  say: (text: string) => void
  react: () => void
}

export const PetCompanionStage = memo(forwardRef<PetCompanionStageRef, { className?: string }>(
  function PetCompanionStage({ className }, ref) {
    const coreRef = useRef<Live2DCoreRef>(null)
    const speechCancelRef = useRef<(() => void) | null>(null)
    const isSpeakingRef = useRef(false)
    const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    const finishTalking = useCallback(() => {
      speechCancelRef.current?.()
      speechCancelRef.current = null
      if (endTimerRef.current) {
        clearTimeout(endTimerRef.current)
        endTimerRef.current = null
      }
      coreRef.current?.setTalking(false)
      isSpeakingRef.current = false
      coreRef.current?.setEmotion("neutral")
    }, [])

    useImperativeHandle(ref, () => ({
      say: (text: string) => {
        if (!text.trim()) return
        finishTalking()
        coreRef.current?.setTalking(true)
        coreRef.current?.setEmotion("happy")
        isSpeakingRef.current = true

        const canSpeak = typeof window !== "undefined" && !!window.speechSynthesis
        if (canSpeak) {
          const { cancel } = speak(text, {
            onEnd: () => {
              isSpeakingRef.current = false
              coreRef.current?.setTalking(false)
              endTimerRef.current = setTimeout(() => {
                coreRef.current?.setEmotion("neutral")
              }, 1200)
            },
            onError: () => {
              isSpeakingRef.current = false
              coreRef.current?.setTalking(false)
              endTimerRef.current = setTimeout(() => {
                coreRef.current?.setEmotion("neutral")
              }, 1200)
            },
          })
          speechCancelRef.current = cancel
          endTimerRef.current = setTimeout(() => {
            cancel()
            finishTalking()
          }, 30000)
        } else {
          speechCancelRef.current = null
          endTimerRef.current = setTimeout(() => {
            finishTalking()
          }, 6000)
        }
      },
      react: () => {
        coreRef.current?.playTap()
        coreRef.current?.setEmotion("happy", 2000)
      },
    }))

    return (
      <div className={cn("relative flex flex-col items-center justify-center overflow-hidden", className)}>
        <div className="relative flex flex-1 items-center justify-center overflow-hidden">
          <Live2DCore
            ref={coreRef}
            width={800}
            height={1000}
            className="h-full w-full"
          />
        </div>
      </div>
    )
  }
))
