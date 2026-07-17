import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { cva, type VariantProps } from "class-variance-authority"

const statusBadgeVariants = cva("", {
  variants: {
    tone: {
      green: "bg-emerald/15 text-emerald border-emerald/20 dark:bg-emerald/20 dark:text-emerald",
      yellow: "bg-amber/15 text-amber border-amber/20 dark:bg-amber/20 dark:text-amber",
      red: "bg-rose/15 text-rose border-rose/20 dark:bg-rose/20 dark:text-rose",
      blue: "bg-teal/15 text-teal border-teal/20 dark:bg-teal/20 dark:text-teal",
      gray: "bg-secondary text-secondary-foreground",
      moss: "bg-moss/15 text-moss border-moss/20 dark:bg-moss/20 dark:text-moss",
      terracotta: "bg-terracotta/15 text-terracotta border-terracotta/20 dark:bg-terracotta/20 dark:text-terracotta",
      teal: "bg-teal/15 text-teal border-teal/20 dark:bg-teal/20 dark:text-teal",
      amber: "bg-amber/15 text-amber border-amber/20 dark:bg-amber/20 dark:text-amber"
    }
  },
  defaultVariants: {
    tone: "gray"
  }
})

interface StatusBadgeProps extends VariantProps<typeof statusBadgeVariants> {
  children: React.ReactNode
  className?: string
  pulse?: boolean
}

export function StatusBadge({ children, tone = "gray", className, pulse }: StatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(statusBadgeVariants({ tone }), pulse && "relative", className)}
    >
      {pulse && (
        <span className="absolute -left-0.5 -top-0.5 flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-40" />
          <span className="relative inline-flex size-2 rounded-full bg-current" />
        </span>
      )}
      <span className={cn(pulse && "pl-2")}>{children}</span>
    </Badge>
  )
}

interface LiveDotProps {
  status: "healthy" | "slow" | "error" | "offline"
  className?: string
  showLabel?: boolean
}

export function LiveDot({ status, className, showLabel }: LiveDotProps) {
  const tone = status === "healthy" ? "green" : status === "slow" ? "yellow" : "red"
  const label = status === "healthy" ? "Live" : status === "slow" ? "Slow" : "Error"
  const colorClass = tone === "green" ? "text-emerald" : tone === "yellow" ? "text-amber" : "text-rose"

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <span className={cn("relative flex size-2.5", colorClass)}>
        {/* Outer alive ring */}
        {status === "healthy" && (
          <span className="absolute -inset-1 inline-flex animate-ping rounded-full bg-current opacity-30" style={{ animationDuration: "2.5s" }} />
        )}
        {/* Middle pulse ring */}
        <span className="absolute -inset-0.5 inline-flex animate-ping rounded-full bg-current opacity-40" style={{ animationDuration: "1.6s" }} />
        {/* Core dot */}
        <span className="relative inline-flex size-2.5 rounded-full bg-current shadow-[0_0_6px_currentColor]" />
      </span>
      {showLabel && <span className="text-xs text-muted-foreground">{label}</span>}
    </div>
  )
}
