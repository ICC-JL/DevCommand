import { useState } from "react"
import { DiffContent } from "./diff-content"
import { ChevronDown, ChevronRight, FileCode } from "lucide-react"

export function DiffViewer({
  filename,
  patch,
  additions,
  deletions,
}: {
  filename: string
  patch?: string
  additions: number
  deletions: number
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center gap-2 bg-muted/40 px-3 py-2 text-left text-sm hover:bg-muted/60 transition-colors"
      >
        {expanded ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
        <FileCode className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-mono">{filename}</span>
        <div className="ml-auto flex shrink-0 items-center gap-2 text-xs">
          {additions > 0 && <span className="text-emerald">+{additions}</span>}
          {deletions > 0 && <span className="text-rose">-{deletions}</span>}
        </div>
      </button>

      {expanded && patch && (
        <div className="max-h-[60vh] overflow-auto bg-[#0d1117]">
          <DiffContent patch={patch} filename={filename} />
        </div>
      )}
    </div>
  )
}
