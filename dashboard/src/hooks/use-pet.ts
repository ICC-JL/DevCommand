import { useState } from "react"

export interface PetState {
  enabled: boolean
  x: number | null
  y: number | null
  mute: boolean
  wander: boolean
  wanderSpeed: number
  voiceEnabled: boolean
  voicePreset: "anime" | "default" | "custom"
  voiceUri: string | null
  voiceRate: number
  voicePitch: number
  voiceVolume: number
}

const STORAGE_KEY = "devcommand-pet"

const DEFAULT_STATE: PetState = {
  enabled: true,
  x: null,
  y: null,
  mute: false,
  wander: true,
  wanderSpeed: 1,
  voiceEnabled: true,
  voicePreset: "anime",
  voiceUri: null,
  voiceRate: 1.2,
  voicePitch: 1.5,
  voiceVolume: 1,
}

function getStoredState(): PetState {
  if (typeof window === "undefined") return DEFAULT_STATE
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return DEFAULT_STATE
    const parsed = JSON.parse(stored) as Partial<PetState>
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_STATE.enabled,
      x: typeof parsed.x === "number" ? parsed.x : null,
      y: typeof parsed.y === "number" ? parsed.y : null,
      mute: typeof parsed.mute === "boolean" ? parsed.mute : DEFAULT_STATE.mute,
      wander: typeof parsed.wander === "boolean" ? parsed.wander : DEFAULT_STATE.wander,
      wanderSpeed: typeof parsed.wanderSpeed === "number" ? parsed.wanderSpeed : DEFAULT_STATE.wanderSpeed,
      voiceEnabled: typeof parsed.voiceEnabled === "boolean" ? parsed.voiceEnabled : DEFAULT_STATE.voiceEnabled,
      voicePreset: parsed.voicePreset ?? DEFAULT_STATE.voicePreset,
      voiceUri: parsed.voiceUri ?? DEFAULT_STATE.voiceUri,
      voiceRate: typeof parsed.voiceRate === "number" ? parsed.voiceRate : DEFAULT_STATE.voiceRate,
      voicePitch: typeof parsed.voicePitch === "number" ? parsed.voicePitch : DEFAULT_STATE.voicePitch,
      voiceVolume: typeof parsed.voiceVolume === "number" ? parsed.voiceVolume : DEFAULT_STATE.voiceVolume,
    }
  } catch {
    return DEFAULT_STATE
  }
}

export function usePet() {
  const [pet, setPetState] = useState<PetState>(getStoredState)

  const setPet = (patch: Partial<PetState>) => {
    setPetState((prev) => {
      const next = { ...prev, ...patch }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }

  return [pet, setPet] as const
}
