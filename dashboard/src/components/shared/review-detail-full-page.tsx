import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { AlertCircle, CheckCircle2, Info, Copy, Trash2, Bot, ChevronDown, ChevronUp, ArrowLeft } from "lucide-react"
import { toast } from "sonner"
import type { ReviewRecord } from "@/lib/review-api"
import { StreamingResult } from "@/components/shared/streaming-result"
import { cn } from "@/lib/utils"

interface ReviewDetailFullPageProps {
  review: ReviewRecord
  onBack: () => void
  onDelete?: (id: number) => void
  animateSummary?: boolean
}

const PREVIEW_COUNT = 2

function SeveritySection({
  title,
  count,
  icon: Icon,
  colorClass,
  borderClass,
  bgClass,
  items,
}: {
  title: string
  count: number
  icon: typeof AlertCircle
  colorClass: string
  borderClass: string
  bgClass: string
  items: string[]
}) {
  const [expanded, setExpanded] = useState(false)
  const hasMore = items.length > PREVIEW_COUNT
  const visible = expanded ? items : items.slice(0, PREVIEW_COUNT)
  const remaining = items.length - PREVIEW_COUNT

  return (
    <div className={cn("flex flex-col gap-3 rounded-lg border p-5", borderClass, bgClass)}>
      <div className={cn("flex items-center gap-2 text-sm font-semibold", colorClass)}>
        <Icon className="size-5" />
        {title} ({count})
      </div>
      <ul className="ml-5 list-disc space-y-2 text-sm leading-relaxed text-foreground">
        {visible.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ul>
      {hasMore && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className={cn(
            "flex items-center gap-1 self-start text-xs font-medium transition-colors hover:underline",
            colorClass
          )}
        >
          {expanded ? (
            <>
              <ChevronUp className="size-3" /> Show less
            </>
          ) : (
            <>
              <ChevronDown className="size-3" /> Show more ({remaining} remaining)
            </>
          )}
        </button>
      )}
    </div>
  )
}

export function ReviewDetailFullPage({ review, onBack, onDelete, animateSummary }: ReviewDetailFullPageProps) {
  const critical = safeParse(review.critical)
  const major = safeParse(review.major)
  const minor = safeParse(review.minor)

  const handleCopy = () => {
    const text = [
      `PR: #${review.pr_number} · ${review.pr_title}`,
      `Repo: ${review.repo_name}`,
      `Provider: ${review.provider}`,
      `Prompt: ${review.prompt_label}`,
      `Summary: ${review.result_summary}`,
      critical.length > 0 ? `Critical: ${critical.join("; ")}` : "",
      major.length > 0 ? `Major: ${major.join("; ")}` : "",
      minor.length > 0 ? `Suggestions: ${minor.join("; ")}` : "",
      `Tokens: ${review.tokens_used}`,
    ].filter(Boolean).join("\n")
    navigator.clipboard.writeText(text)
    toast.success("Review copied to clipboard")
  }

  const handleDelete = () => {
    if (!onDelete) return
    onDelete(review.id)
    onBack()
  }

  return (
    <div className="flex h-full flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" className="gap-2" onClick={onBack}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="outline">#{review.pr_number}</Badge>
            <span>{review.repo_name}</span>
            <span>·</span>
            <span>{review.provider}</span>
            <span>·</span>
            <span>{review.prompt_label}</span>
            {review.tokens_used ? (
              <>
                <span>·</span>
                <Badge variant="secondary">~{review.tokens_used} tokens</Badge>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={handleCopy}>
            <Copy className="size-4" />
            Copy
          </Button>
          {onDelete && (
            <Button variant="destructive" size="sm" className="gap-2" onClick={handleDelete}>
              <Trash2 className="size-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-auto px-6 py-6">
        <Card className="mx-auto max-w-7xl p-6">
          <div className="space-y-6">
            {/* Title */}
            <div className="flex items-center gap-3">
              <Bot className="size-6 text-primary" />
              <h1 className="text-xl font-semibold text-foreground">{review.pr_title}</h1>
            </div>

            {/* Summary */}
            <div className="rounded-lg border border-border bg-muted/30 p-5">
              {animateSummary ? (
                <StreamingResult text={review.result_summary} speed={10} className="text-foreground" />
              ) : (
                <p className="text-sm leading-relaxed text-foreground">{review.result_summary}</p>
              )}
            </div>

            {/* Severity sections */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {critical.length > 0 && (
                <SeveritySection
                  title="Critical Issues"
                  count={critical.length}
                  icon={AlertCircle}
                  colorClass="text-rose"
                  borderClass="border-rose/20"
                  bgClass="bg-rose/10"
                  items={critical}
                />
              )}

              {major.length > 0 && (
                <SeveritySection
                  title="Major Issues"
                  count={major.length}
                  icon={Info}
                  colorClass="text-amber"
                  borderClass="border-amber/20"
                  bgClass="bg-amber/10"
                  items={major}
                />
              )}
            </div>

            {minor.length > 0 && (
              <SeveritySection
                title="Suggestions"
                count={minor.length}
                icon={CheckCircle2}
                colorClass="text-moss"
                borderClass="border-moss/20"
                bgClass="bg-moss/10"
                items={minor}
              />
            )}

            {critical.length === 0 && major.length === 0 && minor.length === 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald/20 bg-emerald/10 p-5 text-sm text-emerald">
                <CheckCircle2 className="size-5" />
                No issues found — code looks good!
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}

function safeParse(value: string | null): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === "string")
    return []
  } catch {
    return value ? [value] : []
  }
}
