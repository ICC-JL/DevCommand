export interface SpeechOptions {
  voiceUri?: string | null
  rate?: number
  pitch?: number
  volume?: number
  onStart?: () => void
  onEnd?: () => void
  onError?: () => void
}

const VOICE_LOAD_TIMEOUT = 3000

let cachedVoices: SpeechSynthesisVoice[] | null = null

export function getVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !window.speechSynthesis) return []
  if (cachedVoices) return cachedVoices
  cachedVoices = window.speechSynthesis.getVoices()
  return cachedVoices
}

export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const voices = getVoices()
    if (voices.length > 0) {
      resolve(voices)
      return
    }

    const synth = window.speechSynthesis
    if (!synth) {
      resolve([])
      return
    }

    let settled = false
    const handler = () => {
      if (settled) return
      const loaded = synth.getVoices()
      if (loaded.length > 0) {
        settled = true
        cachedVoices = loaded
        synth.removeEventListener("voiceschanged", handler)
        resolve(loaded)
      }
    }

    synth.addEventListener("voiceschanged", handler)

    // Some browsers fire voiceschanged before we attach the listener, so also poll briefly.
    const interval = setInterval(() => {
      if (settled) {
        clearInterval(interval)
        return
      }
      const loaded = synth.getVoices()
      if (loaded.length > 0) {
        settled = true
        cachedVoices = loaded
        clearInterval(interval)
        synth.removeEventListener("voiceschanged", handler)
        resolve(loaded)
      }
    }, 100)

    setTimeout(() => {
      if (!settled) {
        settled = true
        clearInterval(interval)
        synth.removeEventListener("voiceschanged", handler)
        resolve(synth.getVoices())
      }
    }, VOICE_LOAD_TIMEOUT)
  })
}

function isLikelyFemaleVoice(voice: SpeechSynthesisVoice): boolean {
  const name = voice.name.toLowerCase()
  const lang = voice.lang.toLowerCase()
  const femaleIndicators = [
    "female",
    "woman",
    "girl",
    "samantha",
    "victoria",
    "karen",
    "moira",
    "fiona",
    "tessa",
    "zira",
    "jenny",
    "aria",
    "sonya",
    "natalie",
    "emma",
    "libby",
    "hazel",
    "sandy",
    "yuzu",
    "hinata",
    "sakura",
    "haruka",
    "nanami",
  ]
  if (femaleIndicators.some((i) => name.includes(i))) return true
  // Japanese voices often pair well with the anime-style model.
  if (lang.startsWith("ja")) return true
  return false
}

function isLikelyMaleVoice(voice: SpeechSynthesisVoice): boolean {
  const name = voice.name.toLowerCase()
  const maleIndicators = ["male", "man", "boy", "david", "fred", "alex", "bruce", "daniel", "james"]
  return maleIndicators.some((i) => name.includes(i))
}

export function pickAnimeVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null

  // Prefer a high-pitch female voice, ideally Japanese for the anime feel.
  const jaFemale = voices.find((v) => v.lang.toLowerCase().startsWith("ja") && isLikelyFemaleVoice(v))
  if (jaFemale) return jaFemale

  const anyFemale = voices.find((v) => isLikelyFemaleVoice(v) && !isLikelyMaleVoice(v))
  if (anyFemale) return anyFemale

  const anyJa = voices.find((v) => v.lang.toLowerCase().startsWith("ja"))
  if (anyJa) return anyJa

  // Fall back to the first non-male voice, or just the first voice.
  const nonMale = voices.find((v) => !isLikelyMaleVoice(v))
  return nonMale ?? voices[0]
}

export function pickVoiceByUri(voices: SpeechSynthesisVoice[], uri: string): SpeechSynthesisVoice | null {
  return voices.find((v) => v.voiceURI === uri) ?? null
}

function stripEmojis(text: string): string {
  // Remove emoji presentation and extended pictographic characters so TTS doesn't read "heart emoji" etc.
  return text.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "").trim()
}

export function speak(text: string, options: SpeechOptions = {}): { cancel: () => void } {
  const { onStart, onEnd, onError } = options

  if (typeof window === "undefined" || !window.speechSynthesis) {
    onEnd?.()
    return { cancel: () => {} }
  }

  const synth = window.speechSynthesis
  const cleanText = stripEmojis(text)

  const doSpeak = (voices: SpeechSynthesisVoice[]) => {
    let voice: SpeechSynthesisVoice | null = null
    if (options.voiceUri) {
      voice = pickVoiceByUri(voices, options.voiceUri)
    }
    if (!voice) {
      voice = pickAnimeVoice(voices)
    }

    const utterance = new SpeechSynthesisUtterance(cleanText)
    utterance.rate = options.rate ?? 1.2
    utterance.pitch = options.pitch ?? 1.5
    utterance.volume = options.volume ?? 1
    if (voice) utterance.voice = voice

    utterance.onstart = () => onStart?.()
    utterance.onend = () => onEnd?.()
    utterance.onerror = () => onError?.()

    synth.cancel()
    synth.speak(utterance)

    return {
      cancel: () => {
        try {
          synth.cancel()
        } catch {
          // ignore
        }
      },
    }
  }

  const voices = getVoices()
  if (voices.length > 0) {
    return doSpeak(voices)
  }

  // Voices not loaded yet; attempt async load and speak if possible.
  loadVoices()
    .then((loaded) => {
      doSpeak(loaded)
    })
    .catch(() => {
      onError?.()
    })

  return {
    cancel: () => {
      try {
        synth.cancel()
      } catch {
        // ignore
      }
    },
  }
}
