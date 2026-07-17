import { Sparkles, Bot, CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"

interface ReviewAvatarProps {
  state: "idle" | "working" | "done"
  className?: string
}

function FloatingSparkle({ delay, size, x }: { delay: number; size: number; x: number }) {
  return (
    <div
      className="absolute animate-sparkle-float pointer-events-none"
      style={{
        left: `${x}%`,
        bottom: "20%",
        animationDelay: `${delay}ms`,
        animationDuration: "2000ms",
      }}
    >
      <Sparkles
        className="text-amber"
        style={{ width: size, height: size, opacity: 0.8 }}
      />
    </div>
  )
}

export function ReviewAvatar({ state, className }: ReviewAvatarProps) {
  const sparkles = [
    { delay: 0, size: 14, x: -10 },
    { delay: 400, size: 10, x: 110 },
    { delay: 800, size: 12, x: 20 },
    { delay: 1200, size: 8, x: 80 },
    { delay: 1600, size: 14, x: 45 },
  ]

  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {/* Floating sparkles */}
      {state === "working" &&
        sparkles.map((s, i) => <FloatingSparkle key={i} {...s} />)}

      {/* Outer glow ring */}
      <div
        className={cn(
          "absolute inset-[-8px] rounded-full blur-lg transition-all duration-700",
          state === "idle" && "bg-primary/0 scale-75",
          state === "working" && "bg-primary/40 scale-110 animate-pulse",
          state === "done" && "bg-emerald/40 scale-110"
        )}
      />

      {/* Secondary glow */}
      <div
        className={cn(
          "absolute inset-[-4px] rounded-full blur-md transition-all duration-500",
          state === "idle" && "bg-primary/0",
          state === "working" && "bg-amber/20 animate-bounce-slow",
          state === "done" && "bg-emerald/20"
        )}
      />

      {/* Inner container */}
      <div
        className={cn(
          "relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border-2 transition-all duration-500",
          state === "idle" && "border-muted bg-muted/50",
          state === "working" && "border-primary bg-primary/10 animate-worker-bounce",
          state === "done" && "border-emerald bg-emerald/10"
        )}
      >
        {state === "done" ? (
          <CheckCircle2 className="size-8 text-emerald animate-pop-in" />
        ) : (
          <Bot
            className={cn(
              "size-8 transition-all duration-500",
              state === "idle" && "text-muted-foreground",
              state === "working" && "text-primary"
            )}
          />
        )}
      </div>

      {/* Status label */}
      <span
        className={cn(
          "absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider transition-all duration-500",
          state === "idle" && "text-muted-foreground opacity-0",
          state === "working" && "text-primary opacity-100",
          state === "done" && "text-emerald opacity-100"
        )}
      >
        {state === "working" && "Reviewing..."}
        {state === "done" && "Complete"}
      </span>
    </div>
  )
}
