import type { LucideIcon } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Sparkline } from "@/components/shared/sparkline"
import { ProgressRing } from "@/components/shared/progress-ring"
import { useCountUp } from "@/hooks/use-count-up"
import { cn } from "@/lib/utils"

interface SummaryCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  tone: "moss" | "terracotta" | "teal" | "amber"
  trend?: string
  sparklineData?: number[]
  progressValue?: number
  progressMax?: number
  className?: string
}

const toneClasses = {
  moss: "from-moss/15 to-moss/5 text-moss",
  terracotta: "from-terracotta/15 to-terracotta/5 text-terracotta",
  teal: "from-teal/15 to-teal/5 text-teal",
  amber: "from-amber/15 to-amber/5 text-amber"
}

const toneTextOnly = {
  moss: "text-moss",
  terracotta: "text-terracotta",
  teal: "text-teal",
  amber: "text-amber"
}

export function SummaryCard({ title, value, icon: Icon, tone, trend, sparklineData, progressValue, progressMax, className }: SummaryCardProps) {
  const numericValue = typeof value === "number" ? value : null
  const countedValue = useCountUp(numericValue ?? 0)

  return (
    <Card className={cn("relative overflow-hidden bg-gradient-to-br from-card/90 to-card/40 transition-all hover:-translate-y-0.5 hover:shadow-md dark:from-card/70 dark:to-card/30", className)}>
      <div className={cn("absolute top-0 right-0 h-24 w-24 -translate-y-1/2 translate-x-1/2 rounded-full bg-gradient-to-br opacity-60 blur-2xl", toneClasses[tone])} />
      <CardContent className="flex items-center gap-4 p-5">
        <div className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br [&_svg]:size-6", toneClasses[tone])}>
          <Icon />
        </div>
        <div className="flex flex-1 flex-col">
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
          <span className="font-mono text-3xl font-semibold tracking-tight text-foreground">{numericValue !== null ? countedValue : value}</span>
          {trend && <span className="text-xs text-muted-foreground">{trend}</span>}
        </div>
        {sparklineData && (
          <div className={cn("shrink-0", toneTextOnly[tone])}>
            <Sparkline
              data={sparklineData}
              width={72}
              height={32}
              stroke="currentColor"
              className="opacity-80"
            />
          </div>
        )}
        {progressValue !== undefined && (
          <div className={cn("flex shrink-0 flex-col items-center gap-0.5", toneTextOnly[tone])}>
            <ProgressRing
              value={progressValue}
              max={progressMax}
              size={40}
              strokeWidth={3}
              color="currentColor"
            />
            <span className="text-[10px] font-medium text-muted-foreground">{progressValue}{progressMax ? `/${progressMax}` : ""}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
