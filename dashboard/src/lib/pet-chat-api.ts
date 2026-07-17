import { sendPetChatMessage as sendPetChatMessageApi, type PetChatMessage } from "@/lib/api-client"

const STORAGE_KEY = "devcommand-pet-chat-history"
const MAX_HISTORY = 50

export type { PetChatMessage }

export interface PetChatState {
  messages: PetChatMessage[]
}

export function loadPetChatHistory(): PetChatMessage[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as PetChatMessage[]
    return Array.isArray(parsed) ? parsed.filter((m) => m && typeof m.content === "string" && ["user", "assistant", "system"].includes(m.role)) : []
  } catch {
    return []
  }
}

export function savePetChatHistory(messages: PetChatMessage[]) {
  if (typeof window === "undefined") return
  try {
    const trimmed = messages.slice(-MAX_HISTORY)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // ignore
  }
}

export function clearPetChatHistory() {
  if (typeof window === "undefined") return
  localStorage.removeItem(STORAGE_KEY)
}

export async function sendPetChat(message: string, history: PetChatMessage[]) {
  return sendPetChatMessageApi({ message, history })
}
