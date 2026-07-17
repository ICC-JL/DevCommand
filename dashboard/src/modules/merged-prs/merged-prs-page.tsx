import { useState, useMemo, useEffect } from "react"
import { useSearchParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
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
import { DetailPanel } from "@/components/shared/detail-panel"
import { StatusBadge } from "@/components/shared/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { getGitHubRepos, getGitHubMergedPullRequests, type GitHubPullRequest } from "@/lib/api-client"
import {
  GitMerge,
  ExternalLink,
  Inbox,
  AlertCircle,
  RefreshCw,
  MessageSquare,
  Users,
  ChevronRight,
  FileSpreadsheet,
  Calendar as CalendarIcon
} from "lucide-react"
import * as XLSX from "xlsx"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(dateStr))
}

function formatDateTime(dateStr: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(dateStr))
}

const PAGE_SIZE = 10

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

export function MergedPRsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get("selected")

  const [search, setSearch] = useState("")
  const [repoFilter, setRepoFilter] = useState<string[]>([])
  const [repoPages, setRepoPages] = useState<Record<string, number>>({})
  const [dateFrom, setDateFrom] = useState<string>("")
  const [dateTo, setDateTo] = useState<string>("")

  const [allRepos, setAllRepos] = useState<string[]>([])
  const [allPRs, setAllPRs] = useState<GitHubPullRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [repoErrors, setRepoErrors] = useState<string[]>([])
  const [usingFallback, setUsingFallback] = useState(false)

  // Load repos and merged PRs on mount
  useEffect(() => {
    async function load() {
      setLoading(true)
      setError(null)
      setRepoErrors([])
      setUsingFallback(false)
      try {
        const repoList = await getGitHubRepos()
        if (repoList.length === 0) {
          setError("No GitHub repos found. Check your PAT in Settings.")
          setUsingFallback(true)
          return
        }

        const repoFullNames = repoList.map((r) => `${r.owner}/${r.name}`)
        setAllRepos(repoFullNames)

        const errors: string[] = []
        const prArrays: GitHubPullRequest[][] = []

        await Promise.all(
          repoList.map(async (r) => {
            try {
              const prs = await getGitHubMergedPullRequests(r.owner, r.name)
              prArrays.push(prs)
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : "Unknown error"
              errors.push(`${r.owner}/${r.name}: ${msg}`)
            }
          })
        )

        if (errors.length > 0) {
          setRepoErrors(errors)
        }

        const all = prArrays.flat()
        setAllPRs(all)
        localStorage.removeItem("devcommand.merged-prs")
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load merged PRs"
        if (msg.includes("401") || msg.includes("PAT is not configured")) {
          setError("GitHub not configured. Go to Settings → Integrations to add your PAT.")
        } else if (msg.includes("403") || msg.includes("rate limit")) {
          setError("GitHub API rate limit exceeded. Try again later.")
        } else {
          setError(msg)
        }
        try {
          const cached = localStorage.getItem("devcommand.merged-prs")
          if (cached) {
            const parsed = JSON.parse(cached)
            setAllPRs(parsed)
          }
        } catch { /* ignore */ }
        setUsingFallback(true)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  // Save to localStorage when PRs update successfully
  useEffect(() => {
    if (!usingFallback && allPRs.length > 0) {
      localStorage.setItem("devcommand.merged-prs", JSON.stringify(allPRs))
    }
  }, [allPRs, usingFallback])

  const repoNames = useMemo(() => allRepos, [allRepos])

  const grouped = useMemo(() => {
    let list = [...allPRs]

    if (search) {
      const q = search.toLowerCase()
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q) ||
          p.branch.toLowerCase().includes(q)
      )
    }

    if (repoFilter.length > 0) {
      list = list.filter((p) => repoFilter.includes(p.repo))
    }

    if (dateFrom) {
      const fromTime = new Date(dateFrom).setHours(0, 0, 0, 0)
      list = list.filter((p) => p.mergedAt && new Date(p.mergedAt).getTime() >= fromTime)
    }

    if (dateTo) {
      const toTime = new Date(dateTo).setHours(23, 59, 59, 999)
      list = list.filter((p) => p.mergedAt && new Date(p.mergedAt).getTime() <= toTime)
    }

    const map: Record<string, GitHubPullRequest[]> = {}
    for (const pr of list) {
      if (!map[pr.repo]) map[pr.repo] = []
      map[pr.repo].push(pr)
    }

    for (const repo of Object.keys(map)) {
      map[repo].sort((a, b) => {
        const aTime = a.mergedAt ? new Date(a.mergedAt).getTime() : 0
        const bTime = b.mergedAt ? new Date(b.mergedAt).getTime() : 0
        return bTime - aTime
      })
    }

    return map
  }, [allPRs, search, repoFilter, dateFrom, dateTo])

  const selectedPR = useMemo(() => {
    if (!selectedId) return null
    return allPRs.find((p) => `${p.repo}#${p.number}` === selectedId) || null
  }, [selectedId, allPRs])

  const handleRowClick = (id: string) => {
    setSearchParams({ selected: id })
  }

  const handleRefresh = async () => {
    setLoading(true)
    setError(null)
    setRepoErrors([])
    setUsingFallback(false)
    try {
      const repoList = await getGitHubRepos()
      if (repoList.length === 0) {
        setError("No GitHub repos found.")
        setUsingFallback(true)
        return
      }

      const repoFullNames = repoList.map((r) => `${r.owner}/${r.name}`)
      setAllRepos(repoFullNames)

      const errors: string[] = []
      const prArrays: GitHubPullRequest[][] = []

      await Promise.all(
        repoList.map(async (r) => {
          try {
            const prs = await getGitHubMergedPullRequests(r.owner, r.name)
            prArrays.push(prs)
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Unknown error"
            errors.push(`${r.owner}/${r.name}: ${msg}`)
          }
        })
      )

      if (errors.length > 0) {
        setRepoErrors(errors)
      }

      const all = prArrays.flat()
      setAllPRs(all)
      setRepoPages({})
      toast.success("Merged PRs refreshed")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to refresh")
      setUsingFallback(true)
    } finally {
      setLoading(false)
    }
  }

  const filteredAll = useMemo(() => {
    return Object.values(grouped).flat()
  }, [grouped])

  const exportToExcel = () => {
    if (filteredAll.length === 0) {
      toast.info("No merged PRs to export")
      return
    }

    const rows = filteredAll.map((pr) => ({
      "PR #": pr.number,
      Title: pr.title,
      Repo: pr.repo,
      Author: pr.author,
      Branch: pr.branch,
      "Merged Date": pr.mergedAt ? formatDate(pr.mergedAt) : "",
      Status: pr.status,
      Comments: pr.comments,
      Reviewers: pr.reviewers.join(", "),
      "GitHub URL": pr.htmlUrl,
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Merged PRs")
    XLSX.writeFile(wb, `merged-prs-${new Date().toISOString().split("T")[0]}.xlsx`)
    toast.success(`Exported ${filteredAll.length} merged PRs`)
  }

  const totalMerged = allPRs.length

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
          <span>Showing cached data. Configure GitHub in Settings to see real merged PRs.</span>
        </div>
      )}

      {repoErrors.length > 0 && !error && (
        <div className="flex flex-col gap-2 rounded-lg bg-rose/10 p-3 text-sm text-rose">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>Failed to load merged PRs for {repoErrors.length} repo(s). Make sure the backend is running the latest code.</span>
          </div>
          <details className="text-xs opacity-80">
            <summary className="cursor-pointer">View details</summary>
            <ul className="mt-1 list-disc pl-4">
              {repoErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="font-heading text-lg">Merged Pull Requests</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {allRepos.length} repos · {totalMerged} merged
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={exportToExcel}>
                    <FileSpreadsheet className="size-4" />
                    Export
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={handleRefresh} disabled={loading}>
                    <RefreshCw className={cn("size-4", loading && "animate-spin")} />
                    Refresh
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
                <SearchInput
                  placeholder="Search merged PRs..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setRepoPages({}) }}
                  className="lg:w-72"
                />
                <RepoCombobox
                  repos={repoNames}
                  value={repoFilter}
                  onChange={(v) => { setRepoFilter(v); setRepoPages({}) }}
                />
                <div className="flex items-center gap-2">
                  <Popover>
                    <PopoverTrigger>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-9 w-[140px] justify-start gap-2 text-left font-normal",
                          !dateFrom && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="size-4" />
                        {dateFrom ? formatDate(dateFrom) : "From"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={dateFrom ? new Date(dateFrom + "T00:00:00") : undefined}
                        onSelect={(date) => {
                          if (date) {
                            const yyyy = date.getFullYear()
                            const mm = String(date.getMonth() + 1).padStart(2, "0")
                            const dd = String(date.getDate()).padStart(2, "0")
                            setDateFrom(`${yyyy}-${mm}-${dd}`)
                            setRepoPages({})
                          }
                        }}
                      />
                    </PopoverContent>
                  </Popover>

                  <Popover>
                    <PopoverTrigger>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-9 w-[140px] justify-start gap-2 text-left font-normal",
                          !dateTo && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="size-4" />
                        {dateTo ? formatDate(dateTo) : "To"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={dateTo ? new Date(dateTo + "T00:00:00") : undefined}
                        onSelect={(date) => {
                          if (date) {
                            const yyyy = date.getFullYear()
                            const mm = String(date.getMonth() + 1).padStart(2, "0")
                            const dd = String(date.getDate()).padStart(2, "0")
                            setDateTo(`${yyyy}-${mm}-${dd}`)
                            setRepoPages({})
                          }
                        }}
                      />
                    </PopoverContent>
                  </Popover>

                  {(dateFrom || dateTo) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => { setDateFrom(""); setDateTo(""); setRepoPages({}) }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>

              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <Card key={i} className="border-border/60">
                    <CardHeader className="pb-2">
                      <Skeleton className="h-5 w-48" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-32 w-full" />
                    </CardContent>
                  </Card>
                ))
              ) : Object.keys(grouped).length === 0 ? (
                <EmptyState
                  icon={Inbox}
                  title="No merged pull requests found"
                  description={
                    allRepos.length > 0
                      ? repoErrors.length > 0
                        ? `Checked ${allRepos.length} repos, but could not fetch merged PRs. See the error banner above.`
                        : `Checked ${allRepos.length} repos — none have merged PRs visible with your PAT.`
                      : "Try adjusting your filters or check your GitHub connection."
                  }
                />
              ) : (
                Object.entries(grouped).map(([repo, prs]) => {
                  const page = repoPages[repo] || 1
                  const totalPages = Math.ceil(prs.length / PAGE_SIZE) || 1
                  const paginated = prs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

                  return (
                    <Card key={repo} className="border-border/60">
                      <CardHeader className="pb-2">
                        <div className="flex items-center gap-2">
                          <ChevronRight className="size-4 text-muted-foreground" />
                          <CardTitle className="font-heading text-sm">{repo}</CardTitle>
                          <span className="text-xs text-muted-foreground">({prs.length} merged)</span>
                        </div>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-3">
                        <div className="rounded-xl border border-border">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>PR</TableHead>
                                <TableHead>Title</TableHead>
                                <TableHead>Author</TableHead>
                                <TableHead>Merged</TableHead>
                                <TableHead>Status</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {paginated.map((pr) => {
                                const id = `${pr.repo}#${pr.number}`
                                return (
                                  <TableRow
                                    key={id}
                                    className={cn(
                                      "cursor-pointer transition-colors hover:bg-muted/40",
                                      selectedId === id && "bg-primary/5"
                                    )}
                                    onClick={() => handleRowClick(id)}
                                  >
                                    <TableCell className="font-mono text-xs">
                                      <div className="flex items-center gap-2">
                                        <GitMerge className="size-3 text-moss" />
                                        #{pr.number}
                                      </div>
                                    </TableCell>
                                    <TableCell className="max-w-xs truncate font-medium text-foreground">
                                      {pr.title}
                                    </TableCell>
                                    <TableCell>{pr.author}</TableCell>
                                    <TableCell>
                                      {pr.mergedAt ? formatDate(pr.mergedAt) : "—"}
                                    </TableCell>
                                    <TableCell>
                                      <StatusBadge tone="moss">Merged</StatusBadge>
                                    </TableCell>
                                  </TableRow>
                                )
                              })}
                            </TableBody>
                          </Table>
                        </div>

                        {prs.length > PAGE_SIZE && (
                          <div className="flex items-center justify-end">
                            <Pagination className="w-auto">
                              <PaginationContent>
                                <PaginationItem>
                                  <PaginationPrevious
                                    onClick={() =>
                                      setRepoPages((prev) => ({ ...prev, [repo]: Math.max(1, page - 1) }))
                                    }
                                    className={cn(page === 1 && "pointer-events-none opacity-50")}
                                  />
                                </PaginationItem>
                                {getPageNumbers(page, totalPages).map((p, i) => (
                                  <PaginationItem key={`${p}-${i}`}>
                                    {p === "..." ? (
                                      <PaginationEllipsis />
                                    ) : (
                                      <PaginationLink
                                        isActive={page === p}
                                        onClick={() =>
                                          setRepoPages((prev) => ({ ...prev, [repo]: p as number }))
                                        }
                                      >
                                        {p}
                                      </PaginationLink>
                                    )}
                                  </PaginationItem>
                                ))}
                                <PaginationItem>
                                  <PaginationNext
                                    onClick={() =>
                                      setRepoPages((prev) => ({
                                        ...prev,
                                        [repo]: Math.min(totalPages, (prev[repo] || 1) + 1)
                                      }))
                                    }
                                    className={cn(page === totalPages && "pointer-events-none opacity-50")}
                                  />
                                </PaginationItem>
                              </PaginationContent>
                            </Pagination>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>

      <DetailPanel
        open={!!selectedPR}
        onOpenChange={(open) => { if (!open) setSearchParams({}) }}
        title={selectedPR?.title || "PR Detail"}
        description={selectedPR ? `#${selectedPR.number}` : undefined}
      >
        {selectedPR && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-muted-foreground">Repo</span>
                <p className="font-mono font-medium">{selectedPR.repo}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Author</span>
                <p className="font-medium">{selectedPR.author}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Branch</span>
                <p className="font-mono">{selectedPR.branch}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Merged</span>
                <p className="font-medium">
                  {selectedPR.mergedAt ? formatDateTime(selectedPR.mergedAt) : "—"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge tone="moss">Merged</StatusBadge>
              <span className="text-xs text-muted-foreground">
                {selectedPR.mergedAt ? formatDate(selectedPR.mergedAt) : ""}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="size-4" />
                <span>{selectedPR.comments} comments</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Users className="size-4" />
                <span>{selectedPR.reviewers.length} reviewers</span>
              </div>
            </div>

            <a
              href={selectedPR.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex"
            >
              <Button variant="outline" size="sm" className="gap-1.5 w-full">
                <ExternalLink className="size-3" />
                Open in GitHub
              </Button>
            </a>
          </div>
        )}
      </DetailPanel>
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
    <div className="relative">
      <Button
        variant="outline"
        role="combobox"
        aria-expanded={open}
        className="w-full justify-between lg:w-56"
        onClick={() => setOpen((o) => !o)}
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
          className={cn("ml-2 size-4 shrink-0 opacity-50 transition-transform", open && "rotate-180")}
        >
          <path d="m7 15 5 5 5-5" />
          <path d="m7 9 5-5 5 5" />
        </svg>
      </Button>

      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-lg lg:w-80">
          <div className="p-2">
            <input
              type="text"
              placeholder="Search repository..."
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none ring-0 placeholder:text-muted-foreground"
              onClick={(e) => e.stopPropagation()}
              readOnly
            />
          </div>
          <div className="max-h-60 overflow-y-auto p-1">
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
            <div
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm cursor-pointer hover:bg-accent"
              onClick={() => clearAll()}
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
            </div>
            {repos.map((repo) => (
              <div
                key={repo}
                className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm cursor-pointer hover:bg-accent"
                onClick={() => toggleRepo(repo)}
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
              </div>
            ))}
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}
    </div>
  )
}
