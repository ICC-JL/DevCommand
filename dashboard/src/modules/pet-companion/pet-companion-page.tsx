import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Send, Trash2, Sparkles, Bot } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { toast } from "sonner"
import { cn, errorMessage } from "@/lib/utils"
import { PetCompanionStage, type PetCompanionStageRef } from "@/components/pet/pet-companion-stage"
import {
  loadPetChatHistory,
  savePetChatHistory,
  clearPetChatHistory,
  sendPetChat,
  type PetChatMessage,
} from "@/lib/pet-chat-api"
import { fadeRise, staggerItem } from "@/lib/motion"

const DEFAULT_PET_NAME = "LANS"

function usePetChat() {
  const [messages, setMessages] = useState<PetChatMessage[]>(() => loadPetChatHistory())
  const [input, setInput] = useState("")
  const [thinking, setThinking] = useState(false)

  useEffect(() => {
    savePetChatHistory(messages)
  }, [messages])

  const sendMessage = async (text: string) => {
    if (!text.trim() || thinking) return
    const userMsg: PetChatMessage = { role: "user", content: text.trim() }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput("")
    setThinking(true)

    try {
      const res = await sendPetChat(userMsg.content, nextMessages)
      if (res.error) {
        toast.error(res.error)
        return
      }
      const assistantMsg: PetChatMessage = { role: "assistant", content: res.reply ?? "..." }
      setMessages((prev) => [...prev, assistantMsg])
      return assistantMsg.content
    } catch (err) {
      toast.error("LANS didn't respond: " + errorMessage(err))
    } finally {
      setThinking(false)
    }
  }

  const clear = () => {
    clearPetChatHistory()
    setMessages([])
    toast.success("Chat history cleared")
  }

  return { messages, input, setInput, thinking, sendMessage, clear }
}

export function PetCompanionPage() {
  const { messages, input, setInput, thinking, sendMessage, clear } = usePetChat()
  const stageRef = useRef<PetCompanionStageRef>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const viewport = scrollRef.current?.querySelector("[data-slot='scroll-area-viewport']")
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
    }
  }, [messages, thinking])

  const handleSend = async () => {
    stageRef.current?.react()
    const reply = await sendMessage(input)
    if (reply) {
      stageRef.current?.say(reply)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex h-[calc(100vh-7rem)] min-h-[28rem] flex-col gap-4 lg:flex-row">
      {/* Chat panel */}
      <Card className="flex flex-1 flex-col overflow-hidden lg:max-w-md xl:max-w-lg">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-full bg-moss/15 text-moss">
              <Bot className="size-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-heading text-sm font-semibold">{DEFAULT_PET_NAME}</span>
              <span className="text-[10px] text-muted-foreground">Pet Companion</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px]">
              OpenRouter
            </Badge>
            <Button
              variant="ghost"
              size="icon-xs"
              title="Clear history"
              onClick={clear}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-3" />
            </Button>
          </div>
        </div>

        <ScrollArea ref={scrollRef} className="flex-1 px-4 py-3">
          <div className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {messages.length === 0 && (
                <motion.div
                  variants={fadeRise}
                  initial="initial"
                  animate="animate"
                  className="rounded-xl bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground"
                >
                  <Sparkles className="mx-auto mb-2 size-5 text-moss" />
                  Say hi to {DEFAULT_PET_NAME}! Ask about code, Acumatica, or just chat.
                </motion.div>
              )}
              {messages.map((msg, i) => (
                <ChatBubble key={i} message={msg} />
              ))}
              {thinking && <ThinkingBubble />}
            </AnimatePresence>
          </div>
        </ScrollArea>

        <div className="border-t border-border p-3">
          <div className="flex items-end gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${DEFAULT_PET_NAME}...`}
              rows={1}
              className="min-h-[2.5rem] resize-none py-2.5"
            />
            <Button
              size="icon"
              onClick={handleSend}
              disabled={!input.trim() || thinking}
              className="shrink-0"
            >
              <Send className="size-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-[10px] text-muted-foreground">
            History is stored only in this browser. Press Enter to send, Shift+Enter for a new line.
          </p>
        </div>
      </Card>

      {/* Pet stage */}
      <Card className="relative flex flex-[1.5] items-center justify-center overflow-hidden border-0">
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-950 via-blue-900 to-slate-900" />
        <div className="absolute inset-0 opacity-40">
          <Stars />
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-emerald-950/80 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-[radial-gradient(ellipse_at_bottom,var(--moss)_0%,transparent_70%)] opacity-20" />

        <PetCompanionStage ref={stageRef} className="absolute inset-4" />

        <div className="absolute top-3 right-3 z-10">
          <Badge variant="secondary" className="gap-1.5 bg-black/30 text-white backdrop-blur-sm">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
            </span>
            Online
          </Badge>
        </div>
      </Card>
    </div>
  )
}

function ChatBubble({ message }: { message: PetChatMessage }) {
  const isUser = message.role === "user"
  return (
    <motion.div
      variants={staggerItem}
      initial="initial"
      animate="animate"
      className={cn("flex gap-2", isUser ? "flex-row-reverse" : "flex-row")}
    >
      <Avatar size="sm" className={cn("mt-0.5", isUser ? "bg-terracotta/20 text-terracotta" : "bg-moss/20 text-moss")}>
        <AvatarFallback className={cn("text-[10px] font-bold", isUser ? "bg-terracotta text-terracotta-foreground" : "bg-moss text-moss-foreground")}>
          {isUser ? "You" : "LANS"}
        </AvatarFallback>
      </Avatar>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
          isUser
            ? "rounded-tr-sm bg-primary text-primary-foreground"
            : "rounded-tl-sm bg-muted text-foreground"
        )}
      >
        {message.content}
      </div>
    </motion.div>
  )
}

function ThinkingBubble() {
  return (
    <motion.div
      variants={staggerItem}
      initial="initial"
      animate="animate"
      className="flex flex-row gap-2"
    >
      <Avatar size="sm" className="mt-0.5 bg-moss/20 text-moss">
        <AvatarFallback className="bg-moss text-[10px] font-bold text-moss-foreground">LANS</AvatarFallback>
      </Avatar>
      <div className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 text-sm text-muted-foreground">
        <span className="inline-flex gap-1">
          <span className="animate-bounce">.</span>
          <span className="animate-bounce [animation-delay:0.15s]">.</span>
          <span className="animate-bounce [animation-delay:0.3s]">.</span>
        </span>
      </div>
    </motion.div>
  )
}

function Stars() {
  const stars = useMemoizedStars()

  return (
    <>
      {stars.map((s) => (
        <motion.div
          key={s.id}
          className="absolute rounded-full bg-white"
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
          }}
          animate={{ opacity: [0.2, 0.9, 0.2] }}
          transition={{
            duration: s.duration,
            repeat: Infinity,
            delay: s.delay,
            ease: "easeInOut",
          }}
        />
      ))}
    </>
  )
}

function useMemoizedStars() {
  const [stars] = useState(() =>
    Array.from({ length: 40 }, (_, i) => ({
      id: i,
      left: `${((i * 73) % 100)}%`,
      top: `${((i * 37) % 70)}%`,
      size: 1 + ((i * 13) % 20) / 10,
      delay: ((i * 17) % 30) / 10,
      duration: 2 + ((i * 11) % 20) / 10,
    }))
  )
  return stars
}

