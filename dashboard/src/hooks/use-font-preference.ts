import { useState, useEffect, useCallback } from "react"

export type FontPreference = "default" | "press-start" | "pixelify" | "vt323"

const STORAGE_KEY = "devcommand-font"

function getStoredFont(): FontPreference {
  if (typeof window === "undefined") return "default"
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === "default" || stored === "press-start" || stored === "pixelify" || stored === "vt323") {
    return stored
  }
  return "default"
}

export function useFontPreference() {
  const [font, setFontState] = useState<FontPreference>(getStoredFont)

  const setFont = useCallback((value: FontPreference) => {
    setFontState(value)
    localStorage.setItem(STORAGE_KEY, value)
    document.documentElement.dataset.font = value === "default" ? "" : value
  }, [])

  useEffect(() => {
    document.documentElement.dataset.font = font === "default" ? "" : font
  }, [font])

  return [font, setFont] as const
}
