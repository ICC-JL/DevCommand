import { useMemo } from "react"
import { cn } from "@/lib/utils"
import { parsePatch, type DiffLine } from "@/lib/diff"

export function DiffContent({ patch }: { patch: string; filename: string }) {
  const lines = useMemo(() => parsePatch(patch), [patch])

  return (
    <div className="min-w-full">
      {lines.map((line, i) => (
        <DiffLineRow key={i} line={line} />
      ))}
    </div>
  )
}

function DiffLineRow({ line }: { line: DiffLine }) {
  if (line.type === "hunk") {
    return (
      <div className="flex bg-[#161b22] text-muted-foreground">
        <div className="shrink-0 select-none px-2 py-0.5 text-right text-[13px] font-mono w-24" />
        <div className="shrink-0 select-none px-2 py-0.5 text-right text-[13px] font-mono w-24" />
        <div className="px-3 py-0.5 text-[13px] font-mono">{line.content}</div>
      </div>
    )
  }

  const bgClass =
    line.type === "add"
      ? "bg-[#0e2f23]"
      : line.type === "del"
        ? "bg-[#3c1518]"
        : "bg-transparent"

  const prefix =
    line.type === "add" ? "+" : line.type === "del" ? "-" : " "

  return (
    <div className={cn("flex hover:bg-[#1f242c]", bgClass)}>
      <div className="shrink-0 select-none px-2 py-0.5 text-right text-[13px] font-mono text-muted-foreground w-24 border-r border-[#30363d]">
        {line.oldLine ?? ""}
      </div>
      <div className="shrink-0 select-none px-2 py-0.5 text-right text-[13px] font-mono text-muted-foreground w-24 border-r border-[#30363d]">
        {line.newLine ?? ""}
      </div>
      <div className="flex-1 px-2 py-0.5 text-[13px] font-mono min-w-0 text-foreground whitespace-pre">
        <span className={cn(
          "select-none mr-1",
          line.type === "add" && "text-emerald",
          line.type === "del" && "text-rose"
        )}>{prefix}</span>
        <span>{line.content || " "}</span>
      </div>
    </div>
  )
}
