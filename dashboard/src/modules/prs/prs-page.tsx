import { useState, useMemo, useEffect, useCallback } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from "@/components/ui/pagination"
import { SearchInput } from "@/components/shared/search-input"
// import { DetailPanel } from "@/components/shared/detail-panel"
import { StatusBadge } from "@/components/shared/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { getGitHubRepos, getGitHubPullRequests, getGitHubPullRequestDetail, type GitHubPullRequest, type GitHubPullRequestDetail } from "@/lib/api-client"
import { getAgingColor, formatRelative } from "@/lib/mock-api"
import { GitPullRequest, ExternalLink, MessageSquare, Users, Inbox, AlertCircle, FileCode, Sparkles, CheckSquare, Square } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { usePreferences } from "@/hooks/use-preferences"
import { DiffContent } from "@/components/shared/diff-content"
import { ResizableSplitPane } from "@/components/shared/resizable-split-pane"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

const statuses = ["Open", "Draft", "Closed", "Merged"] as const
const reviewStatuses = ["Approved", "Changes Requested", "Pending", "No Reviewer"] as const

const checkTone: Record<string, "green" | "red" | "yellow" | "gray"> = {
  Passing: "green",
  Failing: "red",
  Pending: "yellow",
  Skipped: "gray"
}

function getPageNumbers(current: number, total: number): (number | string)[] {
  const delta = 2
  const range: number[] = []
  const rangeWithDots: (number | string)[] = []
  let l: number | undefined

  range.push(1)

  for (let i = current - delta; i <= current + delta; i++) {
    if (i < total && i > 1) {
      range.push(i)
    }
  }

  if (total > 1) {
    range.push(total)
  }

  for (const i of range) {
    if (l) {
      if (i - l === 2) {
        rangeWithDots.push(l + 1)
      } else if (i - l !== 1) {
        rangeWithDots.push("...")
      }
    }
    rangeWithDots.push(i)
    l = i
  }

  return rangeWithDots
}

export function PRsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get("selected")

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [reviewFilter, setReviewFilter] = useState<string>("all")

  const [repoFilter, setRepoFilter] = useState<string[]>([])

  const [includeDrafts, setIncludeDrafts] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 10

  const [allPRs, setAllPRs] = useState<GitHubPullRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [usingFallback, setUsingFallback] = useState(false)

  // Bulk selection state
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedPRs, setSelectedPRs] = useState<Set<string>>(new Set())

  // Detail panel state
  const [selectedDetail, setSelectedDetail] = useState<GitHubPullRequestDetail | null>(null)

  // Main-area diff viewer state
  const [selectedFile, setSelectedFile] = useState<{ name: string; patch?: string; additions: number; deletions: number } | null>(null)

  const navigate = useNavigate()
  const { pushNotification } = useNotifications()
  const { prefs } = usePreferences()

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setUsingFallback(false)
    try {
      // Read previous snapshot before fetching so we can detect new PRs.
      let previousPRs: GitHubPullRequest[] = []
      try {
        const cached = localStorage.getItem("devcommand.prs")
        if (cached) previousPRs = JSON.parse(cached)
      } catch { /* ignore */ }

      const repoList = await getGitHubRepos()
      if (repoList.length === 0) {
        setError("No GitHub repos found. Check your PAT in Settings.")
        setUsingFallback(true)
        return
      }

      const prPromises = repoList.map((r) =>
        getGitHubPullRequests(r.owner, r.name).catch(() => [])
      )
      const prArrays = await Promise.all(prPromises)
      const all = prArrays.flat()

      const previousIds = new Set(previousPRs.map((p) => `${p.repo}#${p.number}`))
      const newPRs = all.filter((p) => !previousIds.has(`${p.repo}#${p.number}`))
      if (newPRs.length > 0 && previousPRs.length > 0 && (prefs?.notificationsNewPr ?? true)) {
        for (const pr of newPRs) {
          pushNotification({
            type: "info",
            message: `New PR opened: #${pr.number} in ${pr.repo}`,
          })
        }
      }

      setAllPRs(all)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load PRs"
      if (msg.includes("401") || msg.includes("PAT is not configured")) {
        setError("GitHub not configured. Go to Settings → Integrations to add your PAT.")
      } else if (msg.includes("403") || msg.includes("rate limit")) {
        setError("GitHub API rate limit exceeded. Try again later.")
      } else {
        setError(msg)
      }
      try {
        const cached = localStorage.getItem("devcommand.prs")
        if (cached) {
          const parsed = JSON.parse(cached)
          setAllPRs(parsed)
        }
      } catch { /* ignore */ }
      setUsingFallback(true)
    } finally {
      setLoading(false)
    }
  }, [prefs, pushNotification])

  // Load repos and PRs on mount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  // Poll for new PRs based on user preference.
  useEffect(() => {
    const intervalMs = (prefs?.refreshPrs ?? 2) * 60 * 1000
    const id = setInterval(() => {
      load()
    }, intervalMs)
    return () => clearInterval(id)
  }, [load, prefs?.refreshPrs])

  // Save to localStorage when PRs update successfully
  useEffect(() => {
    if (!usingFallback && allPRs.length > 0) {
      localStorage.setItem("devcommand.prs", JSON.stringify(allPRs))
    }
  }, [allPRs, usingFallback])

  // Lazy load detail when selected
  useEffect(() => {
    if (!selectedId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedDetail(null)
      setSelectedFile(null)
      return
    }

    const pr = allPRs.find((p) => `${p.repo}#${p.number}` === selectedId)
    if (!pr) return

    setSelectedFile(null)
    ;(async () => {
      try {
        const [owner, repo] = pr.repo.split("/")
        const detail = await getGitHubPullRequestDetail(owner, repo, pr.number)
        setSelectedDetail(detail)
      } catch (err: unknown) {
        toast.error("Failed to load PR detail: " + (err instanceof Error ? err.message : "Unknown error"))
        // Use list-level data as fallback
        setSelectedDetail({
          number: pr.number,
          title: pr.title,
          author: pr.author,
          branch: pr.branch,
          createdAt: pr.createdAt,
          status: pr.status,
          description: pr.description,
          changedFiles: pr.changedFiles,
          comments: pr.comments,
          reviewers: pr.reviewers,
          checksStatus: pr.checksStatus,
          htmlUrl: pr.htmlUrl
        })
      }
    })()
  }, [selectedId, allPRs])

  const repoNames = useMemo(() => {
    return Array.from(new Set(allPRs.map((p) => p.repo)))
  }, [allPRs])

  const filtered = useMemo(() => {
    let list = [...allPRs]
    if (!includeDrafts) list = list.filter((p) => p.status !== "Draft")
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.repo.toLowerCase().includes(q)
      )
    }
    if (statusFilter !== "all") list = list.filter((p) => p.status === statusFilter)
    if (reviewFilter !== "all") list = list.filter((p) => {
      // Map review status from reviewers for real data
      if (p.reviewers.length === 0) return reviewFilter === "No Reviewer"
      return reviewFilter === "Pending" // default for real data until detail loaded
    })
    if (repoFilter.length > 0) list = list.filter((p) => repoFilter.includes(p.repo))
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return list
  }, [allPRs, search, statusFilter, reviewFilter, repoFilter, includeDrafts])

  const totalPages = Math.ceil(filtered.length / pageSize) || 1
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const handleRowClick = (id: string) => {
    if (bulkMode) {
      togglePRSelection(id)
      return
    }
    setSearchParams({ selected: id })
  }

  const togglePRSelection = (id: string) => {
    setSelectedPRs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleReviewPR = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    navigate(`/ai-review?pr=${encodeURIComponent(id)}`)
  }

  const handleBulkReview = () => {
    if (selectedPRs.size === 0) return
    const bulkParam = Array.from(selectedPRs).join(",")
    navigate(`/ai-review?bulk=${encodeURIComponent(bulkParam)}`)
  }

  const agingColor = (dateStr: string) => {
    const c = getAgingColor(new Date(dateStr))
    return c === "green" ? "emerald" : c === "yellow" ? "amber" : "rose"
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-rose/10 p-3 text-sm text-rose">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {usingFallback && !error && (
        <div className="flex items-center gap-2 rounded-lg bg-amber/10 p-3 text-sm text-amber">
          <AlertCircle className="size-4 shrink-0" />
          <span>Showing cached data. Configure GitHub in Settings to see real PRs.</span>
        </div>
      )}

      {!selectedId && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="font-heading text-lg">Pull Requests</CardTitle>
                <p className="text-xs text-muted-foreground">{repoNames.length} repos · {allPRs.filter((p) => p.status === "Open").length} open</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className={cn("gap-1.5", bulkMode && "border-primary text-primary")}
                  onClick={() => {
                    setBulkMode((v) => !v)
                    if (bulkMode) setSelectedPRs(new Set())
                  }}
                >
                  {bulkMode ? <CheckSquare className="size-4" /> : <Square className="size-4" />}
                  {bulkMode ? "Done" : "Select"}
                </Button>
                <Switch id="drafts" checked={includeDrafts} onCheckedChange={setIncludeDrafts} />
                <Label htmlFor="drafts" className="text-sm text-muted-foreground">Include drafts</Label>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <SearchInput
              placeholder="Search PRs..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1) }}
              className="lg:w-72"
            />
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v || "all"); setCurrentPage(1) }}>
              <SelectTrigger className="w-full lg:w-44">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={reviewFilter} onValueChange={(v) => { setReviewFilter(v || "all"); setCurrentPage(1) }}>
              <SelectTrigger className="w-full lg:w-44">
                <SelectValue placeholder="Review" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All reviews</SelectItem>
                {reviewStatuses.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <RepoCombobox
              repos={repoNames}
              value={repoFilter}
              onChange={(v) => { setRepoFilter(v); setCurrentPage(1) }}
            />

          </div>

          <div className="rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  {bulkMode && <TableHead className="w-10" />}
                  <TableHead>PR</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Repo</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Review</TableHead>
                  <TableHead>Checks</TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead className="w-10">AI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={bulkMode ? 9 : 8}><Skeleton className="h-8 w-full" /></TableCell>
                    </TableRow>
                  ))
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={bulkMode ? 9 : 8}>
                      <EmptyState icon={Inbox} title="No pull requests found" description="Try adjusting your filters or check your GitHub connection." />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((pr) => {
                    const id = `${pr.repo}#${pr.number}`
                    const isSelected = selectedPRs.has(id)
                    return (
                      <TableRow
                        key={id}
                        className={cn(
                          "cursor-pointer transition-colors",
                          bulkMode && isSelected && "bg-primary/5",
                          !bulkMode && "hover:bg-muted/40"
                        )}
                        onClick={() => handleRowClick(id)}
                      >
                        {bulkMode && (
                          <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                            <div
                              className={cn(
                                "flex size-4 items-center justify-center rounded-sm border border-primary",
                                isSelected ? "bg-primary text-primary-foreground" : "bg-transparent"
                              )}
                              onClick={() => togglePRSelection(id)}
                            >
                              {isSelected && (
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="size-3">
                                  <path d="M20 6 9 17l-5-5" />
                                </svg>
                              )}
                            </div>
                          </TableCell>
                        )}
                        <TableCell className="font-mono text-xs">
                          <div className="flex items-center gap-2">
                            <GitPullRequest className="size-3 text-muted-foreground" />
                            #{pr.number}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-xs truncate font-medium text-foreground">{pr.title}</TableCell>
                        <TableCell><span className="font-mono text-xs">{pr.repo}</span></TableCell>
                        <TableCell>{pr.author}</TableCell>
                        <TableCell>
                          <StatusBadge tone={pr.reviewers.length === 0 ? "gray" : "yellow"}>
                            {pr.reviewers.length === 0 ? "No Reviewer" : "Pending"}
                          </StatusBadge>
                        </TableCell>
                        <TableCell><StatusBadge tone={checkTone[pr.checksStatus] || "gray"}>{pr.checksStatus}</StatusBadge></TableCell>
                        <TableCell>
                          <StatusBadge tone={agingColor(pr.createdAt) === "emerald" ? "green" : agingColor(pr.createdAt) === "amber" ? "yellow" : "red"}>
                            {formatRelative(new Date(pr.createdAt))}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="w-10">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            onClick={(e) => handleReviewPR(e, id)}
                            title="Review with AI"
                          >
                            <Sparkles className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Bulk review FAB */}
          {bulkMode && selectedPRs.size > 0 && (
            <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 lg:left-[calc(50%+7.5rem)]">
              <Button
                className="gap-2 shadow-lg"
                onClick={handleBulkReview}
              >
                <Sparkles className="size-4" />
                Review Selected ({selectedPRs.size})
              </Button>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing {paginated.length} of {filtered.length} PRs
            </span>
            <Pagination className="w-auto">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className={cn(currentPage === 1 && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>
                {getPageNumbers(currentPage, totalPages).map((p, i) => (
                  <PaginationItem key={`${p}-${i}`}>
                    {p === "..." ? (
                      <PaginationEllipsis />
                    ) : (
                      <PaginationLink isActive={currentPage === p} onClick={() => setCurrentPage(p as number)}>{p}</PaginationLink>
                    )}
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className={cn(currentPage === totalPages && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </CardContent>
      </Card>
      )}

      {selectedId && !selectedDetail && (
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <Skeleton className="h-5 w-48" />
            <Button variant="ghost" size="sm" onClick={() => { setSearchParams({}); setSelectedFile(null); }}>
              Cancel
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-4 gap-3">
              <div className="flex flex-col gap-1"><Skeleton className="h-3 w-12" /><Skeleton className="h-4 w-24" /></div>
              <div className="flex flex-col gap-1"><Skeleton className="h-3 w-12" /><Skeleton className="h-4 w-24" /></div>
              <div className="flex flex-col gap-1"><Skeleton className="h-3 w-12" /><Skeleton className="h-4 w-24" /></div>
              <div className="flex flex-col gap-1"><Skeleton className="h-3 w-12" /><Skeleton className="h-4 w-24" /></div>
            </div>
            <Skeleton className="h-4 w-32" />
            <div className="flex flex-col gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedId && selectedDetail && (
        <ResizableSplitPane
          initialTopPercent={35}
          top={
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between border-b border-border px-4 py-2">
                <div className="flex items-center gap-2">
                  <span className="font-heading text-sm font-medium">{selectedDetail.title}</span>
                  <span className="text-xs text-muted-foreground">#{selectedDetail.number}</span>
                  <StatusBadge tone={selectedDetail.status === "Open" ? "green" : selectedDetail.status === "Draft" ? "gray" : "gray"}>{selectedDetail.status}</StatusBadge>
                </div>
                <Button variant="ghost" size="sm" onClick={() => { setSearchParams({}); setSelectedFile(null); }}>
                  Close
                </Button>
              </div>
              <div className="grid grid-cols-4 gap-3 p-3 text-xs border-b border-border">
                <div><span className="text-muted-foreground">Author</span><p className="font-medium">{selectedDetail.author}</p></div>
                <div><span className="text-muted-foreground">Branch</span><p className="font-mono">{selectedDetail.branch}</p></div>
                <div><span className="text-muted-foreground">Created</span><p>{formatRelative(new Date(selectedDetail.createdAt))}</p></div>
                <div><span className="text-muted-foreground">Reviewers</span><p>{selectedDetail.reviewers.join(", ") || "None"}</p></div>
              </div>
              <div className="flex-1 overflow-auto p-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">Changed Files ({selectedDetail.changedFiles.length})</p>
                <div className="flex flex-col gap-1">
                  {selectedDetail.changedFiles.map((f, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedFile(f)}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                        selectedFile?.name === f.name
                          ? "bg-primary/10 text-primary"
                          : "hover:bg-muted/40"
                      )}
                    >
                      <FileCode className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate font-mono">{f.name}</span>
                      <div className="ml-auto flex shrink-0 items-center gap-1.5">
                        {f.additions > 0 && <span className="text-emerald">+{f.additions}</span>}
                        {f.deletions > 0 && <span className="text-rose">-{f.deletions}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border px-4 py-2">
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="size-4 text-muted-foreground" />
                    <span>{selectedDetail.comments} comments</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="size-4 text-muted-foreground" />
                    <span>{selectedDetail.reviewers.length} reviewers</span>
                  </div>
                </div>
                <a href={selectedDetail.htmlUrl} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="gap-1">
                    <ExternalLink className="size-3" />
                    Open in GitHub
                  </Button>
                </a>
              </div>
            </div>
          }
          bottom={
            selectedFile?.patch ? (
              <div className="h-full overflow-auto bg-[#0d1117]">
                <DiffContent patch={selectedFile.patch} filename={selectedFile.name} />
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Select a file from the list above to view its changes
              </div>
            )
          }
        />
      )}
    </div>
  )
}

function RepoCombobox({
  repos,
  value,
  onChange,
}: {
  repos: string[]
  value: string[]
  onChange: (v: string[]) => void
}) {
  const [open, setOpen] = useState(false)

  const toggleRepo = (repo: string) => {
    if (value.includes(repo)) {
      onChange(value.filter((r) => r !== repo))
    } else {
      onChange([...value, repo])
    }
  }

  const clearAll = () => onChange([])

  const triggerLabel =
    value.length === 0
      ? "All repos"
      : value.length === 1
        ? value[0]
        : `${value.length} repos`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between lg:w-56"
        >
          <span className="truncate">{triggerLabel}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ml-2 size-4 shrink-0 opacity-50"
          >
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
          </svg>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0 lg:w-80" align="start">
        <Command>
          <CommandInput placeholder="Search repository..." />
          <CommandList>
            <CommandEmpty>No repository found.</CommandEmpty>
            <CommandGroup>
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {value.length} selected
                </span>
                {value.length > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      clearAll()
                    }}
                    className="text-xs text-rose hover:underline"
                  >
                    Clear all
                  </button>
                )}
              </div>
              <CommandItem
                value="__all__"
                onSelect={() => clearAll()}
                className="flex items-center gap-2"
              >
                <div
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-sm border border-primary",
                    value.length === 0
                      ? "bg-primary text-primary-foreground"
                      : "bg-transparent"
                  )}
                >
                  {value.length === 0 && (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-3"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                </div>
                <span className={cn(value.length === 0 && "font-medium")}>All repos</span>
              </CommandItem>
              {repos.map((repo) => (
                <CommandItem
                  key={repo}
                  value={repo}
                  onSelect={() => toggleRepo(repo)}
                  className="flex items-center gap-2"
                >
                  <div
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-sm border border-primary",
                      value.includes(repo)
                        ? "bg-primary text-primary-foreground"
                        : "bg-transparent"
                    )}
                  >
                    {value.includes(repo) && (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="size-3"
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    )}
                  </div>
                  <span className="break-all leading-tight">{repo}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
