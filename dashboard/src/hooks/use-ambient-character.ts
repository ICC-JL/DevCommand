import { useState } from "react"

export type AmbientCharacter = "soot" | "noface" | "calcifer" | "off"

const STORAGE_KEY = "devcommand-ambient-character"

function getStoredCharacter(): AmbientCharacter {
  if (typeof window === "undefined") return "soot"
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === "soot" || stored === "noface" || stored === "calcifer" || stored === "off") {
    return stored
  }
  return "soot"
}

export function useAmbientCharacter() {
  const [character, setCharacter] = useState<AmbientCharacter>(getStoredCharacter)

  const update = (value: AmbientCharacter) => {
    setCharacter(value)
    localStorage.setItem(STORAGE_KEY, value)
  }

  return [character, update] as const
}
