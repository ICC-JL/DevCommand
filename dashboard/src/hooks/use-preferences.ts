import { useState, useEffect } from "react"
import { getPreferences, type PreferencesDto } from "@/lib/api-client"

export function usePreferences() {
  const [prefs, setPrefs] = useState<PreferencesDto | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getPreferences()
      .then((data) => {
        if (!cancelled) setPrefs(data)
      })
      .catch(() => {
        if (!cancelled) setPrefs(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  return { prefs, loading }
}
