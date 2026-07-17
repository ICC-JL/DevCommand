import { useState, useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from "@/components/ui/pagination"
import { SearchInput } from "@/components/shared/search-input"
import { DetailPanel } from "@/components/shared/detail-panel"
import { StatusBadge } from "@/components/shared/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { useMockQuery } from "@/hooks/use-mock-query"
import { fetchCases, formatDateTime, formatRelative, type Case, type CasePriority, type CaseStatus } from "@/lib/mock-api"
import { cases as initialCases } from "@/lib/mock-data"
import { ArrowUpDown, Inbox, Calendar, User } from "lucide-react"
import { cn } from "@/lib/utils"

const priorities: CasePriority[] = ["Critical", "High", "Medium", "Low"]
const statuses: CaseStatus[] = ["Open", "In Progress", "Pending", "Resolved", "Closed"]

const priorityTone: Record<CasePriority, "red" | "yellow" | "blue" | "gray"> = {
  Critical: "red",
  High: "yellow",
  Medium: "blue",
  Low: "gray"
}

const statusTone: Record<CaseStatus, "moss" | "amber" | "teal" | "gray"> = {
  Open: "moss",
  "In Progress": "teal",
  Pending: "amber",
  Resolved: "gray",
  Closed: "gray"
}

export function CasesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get("selected")

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<CaseStatus | "all">("all")
  const [priorityFilter, setPriorityFilter] = useState<CasePriority | "all">("all")
  const [clientFilter, setClientFilter] = useState("")
  const [sortBy, setSortBy] = useState<keyof Case | null>(null)
  const [sortDesc, setSortDesc] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 10

  const { data: allCases, loading } = useMockQuery(fetchCases, [], { initialData: initialCases })

  const filtered = useMemo(() => {
    if (!allCases) return []
    let list = [...allCases]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((c) => c.title.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((c) => c.status === statusFilter)
    if (priorityFilter !== "all") list = list.filter((c) => c.priority === priorityFilter)
    if (clientFilter) list = list.filter((c) => c.client.toLowerCase().includes(clientFilter.toLowerCase()))
    if (sortBy) {
      list.sort((a, b) => {
        const aVal = a[sortBy]
        const bVal = b[sortBy]
        if (aVal instanceof Date && bVal instanceof Date) {
          return sortDesc ? bVal.getTime() - aVal.getTime() : aVal.getTime() - bVal.getTime()
        }
        if (typeof aVal === "string" && typeof bVal === "string") {
          return sortDesc ? bVal.localeCompare(aVal) : aVal.localeCompare(bVal)
        }
        return 0
      })
    }
    return list
  }, [allCases, search, statusFilter, priorityFilter, clientFilter, sortBy, sortDesc])

  const totalPages = Math.ceil(filtered.length / pageSize) || 1
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const selectedCase = allCases?.find((c) => c.id === selectedId)

  const handleSort = (key: keyof Case) => {
    if (sortBy === key) {
      setSortDesc((d) => !d)
    } else {
      setSortBy(key)
      setSortDesc(true)
    }
  }

  const handleRowClick = (id: string) => {
    setSearchParams({ selected: id })
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-heading text-lg">Cases & CMS</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <SearchInput
              placeholder="Search cases..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1) }}
              className="lg:w-72"
            />
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter((v || "all") as CaseStatus | "all"); setCurrentPage(1) }}>
              <SelectTrigger className="w-full lg:w-44">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter((v || "all") as CasePriority | "all"); setCurrentPage(1) }}>
              <SelectTrigger className="w-full lg:w-44">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                {priorities.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              placeholder="Client name"
              value={clientFilter}
              onChange={(e) => { setClientFilter(e.target.value); setCurrentPage(1) }}
              className="lg:w-52"
            />
          </div>

          <div className="rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28 cursor-pointer" onClick={() => handleSort("id")}>
                    <div className="flex items-center gap-1">Case ID <ArrowUpDown className="size-3" /></div>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => handleSort("title")}>
                    <div className="flex items-center gap-1">Title <ArrowUpDown className="size-3" /></div>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => handleSort("client")}>Client</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => handleSort("lastUpdated")}>
                    <div className="flex items-center gap-1">Updated <ArrowUpDown className="size-3" /></div>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell>
                    </TableRow>
                  ))
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <EmptyState icon={Inbox} title="No cases found" description="Try adjusting your filters." />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((c) => (
                    <TableRow
                      key={c.id}
                      className="cursor-pointer transition-colors hover:bg-muted/40"
                      onClick={() => handleRowClick(c.id)}
                    >
                      <TableCell className="font-mono text-xs">{c.id}</TableCell>
                      <TableCell className="font-medium text-foreground">{c.title}</TableCell>
                      <TableCell>{c.client}</TableCell>
                      <TableCell><StatusBadge tone={statusTone[c.status]}>{c.status}</StatusBadge></TableCell>
                      <TableCell><StatusBadge tone={priorityTone[c.priority]}>{c.priority}</StatusBadge></TableCell>
                      <TableCell><div className="flex items-center gap-1.5"><User className="size-3 text-muted-foreground" /> {c.assignedTo}</div></TableCell>
                      <TableCell><div className="flex items-center gap-1.5"><Calendar className="size-3 text-muted-foreground" /> {formatRelative(c.lastUpdated)}</div></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing {paginated.length} of {filtered.length} cases
            </span>
            <Pagination className="w-auto">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className={cn(currentPage === 1 && "pointer-events-none opacity-50")}
                  />
                </PaginationItem>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <PaginationItem key={p}>
                    <PaginationLink
                      isActive={currentPage === p}
                      onClick={() => setCurrentPage(p)}
                    >
                      {p}
                    </PaginationLink>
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

      <DetailPanel
        open={!!selectedCase}
        onOpenChange={(open) => { if (!open) setSearchParams({}) }}
        title={selectedCase?.title || "Case Detail"}
        description={selectedCase?.id}
      >
        {selectedCase && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <StatusBadge tone={statusTone[selectedCase.status]}>{selectedCase.status}</StatusBadge>
              <StatusBadge tone={priorityTone[selectedCase.priority]}>{selectedCase.priority}</StatusBadge>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Client</span>
                <p className="font-medium">{selectedCase.client}</p>
              </div>
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Assigned To</span>
                <p className="font-medium">{selectedCase.assignedTo}</p>
              </div>
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Last Updated</span>
                <p className="font-medium">{formatDateTime(selectedCase.lastUpdated)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">Description</span>
              <p className="text-sm leading-relaxed text-foreground">{selectedCase.description}</p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">History</span>
              <div className="flex flex-col gap-2">
                {selectedCase.history.map((h, i) => (
                  <div key={i} className="flex flex-col rounded-lg bg-muted/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{h.action}</span>
                      <span className="text-xs text-muted-foreground">{formatRelative(h.date)}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">by {h.by}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailPanel>
    </div>
  )
}
