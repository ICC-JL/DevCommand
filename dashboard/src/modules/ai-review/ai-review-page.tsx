import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { getGlobalSettings, type GlobalSettingsDto } from "@/lib/api-client"
import { getGitHubRepos, getGitHubPullRequests, getGitHubPullRequestDetail, type GitHubPullRequest } from "@/lib/api-client"
import { reviewPullRequest, type ReviewPullRequestResult } from "@/lib/api-client"
import { getBackendReviewHistory, createBackendReview, deleteBackendReview } from "@/lib/api-client"
import { getRepoRuleByRepo } from "@/lib/repo-rules-api"
import { getAllReviews, createReview, deleteReview, type ReviewRecord } from "@/lib/review-api"
import { formatRelative } from "@/lib/mock-api"
import { ReviewDetailFullPage } from "@/components/shared/review-detail-full-page"
import { ReviewAvatar } from "@/components/shared/review-avatar"
import { StatusBadge } from "@/components/shared/status-badge"
import { Sparkles, Inbox, CheckCircle2, Loader2, Download, Search, X, ChevronDown, ChevronUp } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useNotifications } from "@/hooks/use-notifications"

interface QueueItem {
  prId: string
  repo: string
  number: number
  title: string
  status: "fetching" | "analyzing" | "generating" | "done"
}

const queueStatusLabels: Record<string, string> = {
  fetching: "Fetching diff...",
  analyzing: "Analyzing...",
  generating: "Generating...",
}

export function AIReviewPage() {
  const [searchParams] = useSearchParams()
  const initialPrParam = searchParams.get("pr")
  const initialBulkParam = searchParams.get("bulk")

  const [settings, setSettings] = useState<GlobalSettingsDto | null>(null)
  const [prs, setPRs] = useState<GitHubPullRequest[]>([])
  const [prsLoading, setPrsLoading] = useState(true)
  const [selectedPRs, setSelectedPRs] = useState<Set<string>>(new Set())

  const [selectedProvider, setSelectedProvider] = useState("kimi")
  const [customPrompt, setCustomPrompt] = useState("")
  const [prSearch, setPrSearch] = useState("")
  const [instructionsOpen, setInstructionsOpen] = useState(false)

  const [queue, setQueue] = useState<QueueItem[]>([])
  const [history, setHistory] = useState<ReviewRecord[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)

  const [detailReview, setDetailReview] = useState<ReviewRecord | null>(null)
  const [detailAnimate, setDetailAnimate] = useState(false)

  const doneTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const viewedReviews = useRef<Set<number>>(new Set())
  const previousHistoryIds = useRef<Set<number>>(new Set())
  const historyInitialLoadRef = useRef(true)
  const { pushNotification } = useNotifications()

  // Load settings
  useEffect(() => {
    getGlobalSettings().then(setSettings).catch(() => {})
  }, [])

  // Load real PRs
  useEffect(() => {
    async function load() {
      setPrsLoading(true)
      try {
        const repoList = await getGitHubRepos()
        if (repoList.length === 0) { setPRs([]); return }
        const prArrays = await Promise.all(repoList.map((r) => getGitHubPullRequests(r.owner, r.name).catch(() => [])))
        const all = prArrays.flat()
        setPRs(all)

        const toSelect = new Set<string>()
        if (initialPrParam) toSelect.add(initialPrParam)
        if (initialBulkParam) initialBulkParam.split(",").forEach((id) => { if (id.trim()) toSelect.add(id.trim()) })
        const valid = new Set(Array.from(toSelect).filter((id) => all.some((p) => `${p.repo}#${p.number}` === id)))
        if (valid.size > 0) setSelectedPRs(valid)
      } catch { setPRs([]) } finally { setPrsLoading(false) }
    }
    load()
  }, [initialPrParam, initialBulkParam])

  // Load history — merge backend (source of truth) with local SQLite cache
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)
    try {
      // Try backend first
      const backendRows = await getBackendReviewHistory()
      let next: ReviewRecord[] = []
      if (backendRows.length > 0) {
        // Backend is source of truth
        const merged = backendRows.map((r) => ({
          id: r.id,
          pr_number: r.prNumber,
          repo_name: r.repoName,
          pr_title: r.prTitle,
          provider: r.provider,
          prompt_label: r.promptLabel,
          result_summary: r.resultSummary,
          critical: r.critical ?? "",
          major: r.major ?? "",
          minor: r.minor ?? "",
          tokens_used: r.tokensUsed,
          full_result: r.fullResult ?? "",
          created_at: r.createdAt
        }))
        next = merged as unknown as ReviewRecord[]
      } else {
        // Fallback to local SQLite
        next = await getAllReviews()
      }

      const previousIds = previousHistoryIds.current
      const newReviews = next.filter((r) => !previousIds.has(r.id))
      if (!historyInitialLoadRef.current) {
        for (const r of newReviews) {
          pushNotification({
            type: "success",
            message: `AI review finished for #${r.pr_number} in ${r.repo_name}`,
          })
        }
      }
      historyInitialLoadRef.current = false
      previousHistoryIds.current = new Set(next.map((r) => r.id))
      setHistory(next)
    } catch {
      const fallback = await getAllReviews().catch(() => [])
      const previousIds = previousHistoryIds.current
      const newReviews = fallback.filter((r) => !previousIds.has(r.id))
      if (!historyInitialLoadRef.current) {
        for (const r of newReviews) {
          pushNotification({
            type: "success",
            message: `AI review finished for #${r.pr_number} in ${r.repo_name}`,
          })
        }
      }
      historyInitialLoadRef.current = false
      previousHistoryIds.current = new Set(fallback.map((r) => r.id))
      setHistory(fallback)
    } finally {
      setHistoryLoading(false)
    }
  }, [pushNotification])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadHistory()
  }, [loadHistory])

  // Poll review history so the pet can react to reviews run elsewhere.
  useEffect(() => {
    const id = setInterval(() => {
      loadHistory()
    }, 2 * 60 * 1000)
    return () => clearInterval(id)
  }, [loadHistory])

  // Auto-load repo rules
  useEffect(() => {
    const firstId = Array.from(selectedPRs)[0]
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!firstId) { setCustomPrompt(""); return }
    const pr = prs.find((p) => `${p.repo}#${p.number}` === firstId)
    if (!pr?.repo) { setCustomPrompt(""); return }
    let cancelled = false
    getRepoRuleByRepo(pr.repo).then((rule) => {
      if (cancelled) return
      if (rule?.rules) setCustomPrompt(rule.rules)
      else setCustomPrompt("")
    }).catch(() => { if (!cancelled) setCustomPrompt("") })
    return () => { cancelled = true }
  }, [selectedPRs, prs])

  const togglePR = (id: string) => {
    setSelectedPRs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const removePR = (id: string) => {
    setSelectedPRs((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }

  const filteredPRs = useMemo(() => {
    if (!prSearch.trim()) return prs
    const q = prSearch.toLowerCase()
    return prs.filter((p) =>
      p.title.toLowerCase().includes(q) ||
      p.repo.toLowerCase().includes(q) ||
      p.author.toLowerCase().includes(q) ||
      String(p.number).includes(q)
    )
  }, [prs, prSearch])

  const activeProviderName = selectedProvider === "kimi" ? "Kimi" : selectedProvider === "openrouter" ? "OpenRouter" : "OpenCode Go"
  const activeModel = selectedProvider === "kimi" ? (settings?.kimiModel || "kimi-for-coding") : ""
  const isReady = selectedPRs.size > 0 && selectedProvider

  // Run review pipeline
  const handleRun = async () => {
    if (!isReady || queue.length > 0) return

    const prIds = Array.from(selectedPRs)
    const initialQueue: QueueItem[] = prIds.map((id) => {
      const pr = prs.find((p) => `${p.repo}#${p.number}` === id)!
      return { prId: id, repo: pr.repo, number: pr.number, title: pr.title, status: "fetching" }
    })
    setQueue(initialQueue)

    for (let i = 0; i < prIds.length; i++) {
      const prId = prIds[i]
      const pr = prs.find((p) => `${p.repo}#${p.number}` === prId)!

      // Update status to fetching
      setQueue((q) => q.map((item) => item.prId === prId ? { ...item, status: "fetching" } : item))

      // Fetch diff
      let detail: Awaited<ReturnType<typeof getGitHubPullRequestDetail>> | null = null
      try {
        const [owner, repo] = pr.repo.split("/")
        detail = await getGitHubPullRequestDetail(owner, repo, pr.number)
      } catch { /* use empty diff */ }

      // Analyzing
      setQueue((q) => q.map((item) => item.prId === prId ? { ...item, status: "analyzing" } : item))
      await new Promise((r) => setTimeout(r, 700 + Math.random() * 500))

      // Generating — call Kimi API via backend proxy
      setQueue((q) => q.map((item) => item.prId === prId ? { ...item, status: "generating" } : item))
      const promptLabel = customPrompt ? "Custom Rules" : "Repo Rules"
      const diffPatches = detail?.changedFiles.map((f) => f.patch || "").filter((p) => p.length > 0) || []

      let reviewResult: ReviewPullRequestResult
      try {
        reviewResult = await reviewPullRequest({
          prNumber: pr.number,
          repo: pr.repo,
          title: pr.title,
          diffPatches,
          rules: customPrompt || undefined
        })
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to call review API"
        reviewResult = {
          summary: "",
          critical: [],
          major: ["Review API call failed: " + msg],
          minor: [],
          tokensUsed: 0,
          error: msg
        }
      }

      if (reviewResult.error) {
        toast.error(`Review failed for #${pr.number}: ${reviewResult.error}`)
        pushNotification({
          type: "error",
          message: `AI review failed for #${pr.number} in ${pr.repo}: ${reviewResult.error}`,
        })
      } else {
        pushNotification({
          type: "success",
          message: `AI review completed for #${pr.number} in ${pr.repo}`,
        })
      }

      // Done
      setQueue((q) => q.map((item) => item.prId === prId ? { ...item, status: "done" } : item))

      // Save to local SQLite history
      try {
        await createReview({
          pr_number: pr.number,
          repo_name: pr.repo,
          pr_title: pr.title,
          provider: activeProviderName,
          prompt_label: promptLabel,
          result_summary: reviewResult.summary || reviewResult.error || "No summary",
          critical: JSON.stringify(reviewResult.critical),
          major: JSON.stringify(reviewResult.major),
          minor: JSON.stringify(reviewResult.minor),
          tokens_used: reviewResult.tokensUsed,
          full_result: ""
        })
      } catch (err: unknown) {
        console.error("Failed to save review to local history:", err instanceof Error ? err.message : err)
      }

      // Save to backend (source of truth)
      try {
        await createBackendReview({
          prNumber: pr.number,
          repoName: pr.repo,
          prTitle: pr.title,
          provider: activeProviderName,
          promptLabel: promptLabel,
          resultSummary: reviewResult.summary || reviewResult.error || "No summary",
          critical: JSON.stringify(reviewResult.critical),
          major: JSON.stringify(reviewResult.major),
          minor: JSON.stringify(reviewResult.minor),
          tokensUsed: reviewResult.tokensUsed,
          fullResult: ""
        })
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        console.error("Failed to save review to backend:", msg)
        toast.warning("Review saved locally only — backend save failed: " + msg)
      }

      // Linger for 2.5s then remove from queue
      const timer = setTimeout(() => {
        setQueue((q) => q.filter((item) => item.prId !== prId))
        doneTimers.current.delete(prId)
        loadHistory()
      }, 2500)
      doneTimers.current.set(prId, timer)
    }

    toast.success(`AI review completed for ${prIds.length} PR${prIds.length > 1 ? "s" : ""}`)
  }

  const handleDeleteHistory = async (id: number) => {
    try {
      await deleteReview(id)
      try { await deleteBackendReview(id) } catch { /* backend may not have it */ }
      setHistory((prev) => prev.filter((h) => h.id !== id))
      toast.success("Deleted")
    } catch { toast.error("Failed to delete") }
  }

  const handleExportHistory = () => {
    if (history.length === 0) return
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `review-history-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("History exported")
  }

  const openReviewDetail = (review: ReviewRecord) => {
    setDetailAnimate(!viewedReviews.current.has(review.id))
    viewedReviews.current.add(review.id)
    setDetailReview(review)
  }

  const allDone = queue.length > 0 && queue.every((q) => q.status === "done")

  if (detailReview) {
    return (
      <ReviewDetailFullPage
        review={detailReview}
        onBack={() => setDetailReview(null)}
        onDelete={handleDeleteHistory}
        animateSummary={detailAnimate}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Section 1: Review Settings ─── */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-heading text-lg">Review Settings</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {/* Selected PR chips */}
          {selectedPRs.size > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Array.from(selectedPRs).map((id) => {
                const pr = prs.find((p) => `${p.repo}#${p.number}` === id)
                if (!pr) return null
                return (
                  <div
                    key={id}
                    className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px]"
                  >
                    <span className="font-medium text-primary">#{pr.number}</span>
                    <span className="max-w-[120px] truncate text-muted-foreground">{pr.title}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); removePR(id) }}
                      className="ml-0.5 rounded-full p-0.5 text-muted-foreground hover:bg-primary/20 hover:text-primary"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {/* PRs searchable list */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm">Pull Requests</Label>
              <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => {
                const allIds = filteredPRs.map((p) => `${p.repo}#${p.number}`)
                const allSelected = allIds.every((id) => selectedPRs.has(id))
                setSelectedPRs(allSelected ? new Set() : new Set(allIds))
              }}>
                {filteredPRs.every((p) => selectedPRs.has(`${p.repo}#${p.number}`)) ? "Deselect all" : "Select all"}
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by title, repo, author, or number..."
                value={prSearch}
                onChange={(e) => setPrSearch(e.target.value)}
                className="w-full rounded-md border border-border bg-muted/30 py-1.5 pl-8 pr-3 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary/20"
              />
            </div>
            <div className="max-h-56 overflow-auto rounded-lg border border-border pr-1 scrollbar-dark">
              {prsLoading ? (
                <div className="flex flex-col gap-1 p-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : filteredPRs.length === 0 ? (
                <div className="p-3 text-xs text-muted-foreground">
                  {prSearch ? "No PRs match your search." : "No PRs available. Check GitHub connection."}
                </div>
              ) : (
                <div className="flex flex-col">
                  {filteredPRs.map((pr) => {
                    const id = `${pr.repo}#${pr.number}`
                    const checked = selectedPRs.has(id)
                    return (
                      <div
                        key={id}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2 text-xs transition-colors last:border-b-0",
                          checked
                            ? "bg-primary/[0.04] hover:bg-primary/[0.08]"
                            : "hover:bg-muted/40"
                        )}
                        onClick={() => togglePR(id)}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => {}}
                          className="size-4 shrink-0"
                        />
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            #{pr.number}
                          </span>
                          <span className={cn("min-w-0 flex-1 truncate font-medium", checked && "text-primary")}>
                            {pr.title}
                          </span>
                          <span className="hidden shrink-0 text-[10px] text-muted-foreground sm:inline">
                            {pr.repo}
                          </span>
                          <span className="hidden shrink-0 text-[10px] text-muted-foreground md:inline">
                            {pr.author}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Controls row */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-sm">AI Provider</Label>
            <Select value={selectedProvider} onValueChange={(v) => setSelectedProvider(v || "")}>
              <SelectTrigger><SelectValue placeholder="Select provider" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="kimi">Kimi</SelectItem>
                <SelectItem value="openrouter">OpenRouter</SelectItem>
                <SelectItem value="opencode">OpenCode Go</SelectItem>
              </SelectContent>
            </Select>
            {activeModel && <p className="text-xs text-muted-foreground">Model: {activeModel}</p>}
          </div>

          {/* Collapsible Custom Instructions */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => setInstructionsOpen((v) => !v)}
              className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs transition-colors hover:bg-muted/40"
            >
              <span className="font-medium">Custom Instructions</span>
              {instructionsOpen ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />}
            </button>
            {instructionsOpen && (
              <Textarea
                placeholder="Add extra context for the review..."
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                className="min-h-[80px] resize-none text-xs"
              />
            )}
          </div>

          <Button className="w-full gap-2" disabled={!isReady || queue.length > 0} onClick={handleRun}>
            <Sparkles className="size-4" />
            {queue.length > 0 ? "Review in progress..." : "Run AI Review"}
          </Button>
        </CardContent>
      </Card>

      {/* ─── Section 2: Reviewing on Process ─── */}
      {queue.length > 0 && (
        <Card className={cn(allDone && "border-emerald/30 bg-emerald/[0.02]")}>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg">
              {allDone ? "Review Complete" : "Reviewing on Process"}
            </CardTitle>
            <Badge variant={allDone ? "default" : "secondary"}>
              {queue.filter((q) => q.status === "done").length} / {queue.length} done
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div className="flex justify-center pt-2 pb-8">
              <ReviewAvatar state={allDone ? "done" : "working"} />
            </div>
            {queue.map((item) => (
              <div
                key={item.prId}
                className={cn(
                  "flex items-center justify-between rounded-lg border px-3 py-2 transition-all",
                  item.status === "done"
                    ? "border-emerald/20 bg-emerald/5"
                    : "border-border bg-muted/20"
                )}
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    #{item.number} · {item.title}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{item.repo}</span>
                </div>
                <StatusBadge tone={item.status === "done" ? "moss" : "teal"} pulse={item.status !== "done"}>
                  <span className="inline-flex items-center gap-1">
                    {item.status === "done" ? <CheckCircle2 className="size-3" /> : <Loader2 className="size-3 animate-spin" />}
                    {item.status === "done" ? "Done" : queueStatusLabels[item.status]}
                  </span>
                </StatusBadge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ─── Section 3: Review History ─── */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="font-heading text-lg">Review History</CardTitle>
            <span className="text-xs text-muted-foreground">{history.length} reviews</span>
          </div>
          <Button variant="outline" size="sm" className="gap-2" onClick={handleExportHistory}>
            <Download className="size-3.5" />
            Export
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PR</TableHead>
                  <TableHead>Repo</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Prompt</TableHead>
                  <TableHead>Tokens</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                  ))
                ) : history.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <div className="flex flex-col items-center gap-2 py-6">
                        <Inbox className="size-8 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">No review history yet</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  history.map((h) => (
                    <TableRow
                      key={h.id}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => openReviewDetail(h)}
                    >
                      <TableCell className="font-mono text-xs">#{h.pr_number}</TableCell>
                      <TableCell className="font-mono text-xs">{h.repo_name}</TableCell>
                      <TableCell className="max-w-xs truncate">{h.pr_title}</TableCell>
                      <TableCell>{h.provider}</TableCell>
                      <TableCell>{h.prompt_label}</TableCell>
                      <TableCell>{h.tokens_used ?? "-"}</TableCell>
                      <TableCell>{formatRelative(new Date(h.created_at))}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

    </div>
  )
}
