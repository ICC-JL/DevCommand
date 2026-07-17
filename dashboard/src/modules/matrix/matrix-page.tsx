import { useState, useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { fetchClients, formatRelative, type UpgradeStatus } from "@/lib/mock-api"
import { clientsMatrix as initialClients } from "@/lib/mock-data"
import { ArrowUpDown, Inbox } from "lucide-react"
import { cn } from "@/lib/utils"

const statuses: UpgradeStatus[] = ["Up to Date", "Upgrade Planned", "Upgrade Overdue", "Version Gap"]

const statusTone: Record<UpgradeStatus, "green" | "yellow" | "red" | "blue"> = {
  "Up to Date": "green",
  "Upgrade Planned": "yellow",
  "Upgrade Overdue": "red",
  "Version Gap": "blue"
}

export function MatrixPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get("selected")

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<UpgradeStatus | "all">("all")
  const [productFilter, setProductFilter] = useState<"all" | "philtax" | "cfm">("all")
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 10

  const { data: allClients, loading } = useMockQuery(fetchClients, [], { initialData: initialClients })

  const filtered = useMemo(() => {
    if (!allClients) return []
    let list = [...allClients]
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((c) => c.name.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") list = list.filter((c) => c.status === statusFilter)
    if (productFilter !== "all") {
      list = list.filter((c) => productFilter === "philtax" ? c.currentPhiltax !== c.plannedPhiltax : c.currentCfm !== c.plannedCfm)
    }
    list.sort((a, b) => a.name.localeCompare(b.name))
    return list
  }, [allClients, search, statusFilter, productFilter])

  const totalPages = Math.ceil(filtered.length / pageSize) || 1
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const selectedClient = allClients?.find((c) => c.id === selectedId)

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="font-heading text-lg">Client Product Matrix</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <SearchInput
              placeholder="Search clients..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1) }}
              className="lg:w-72"
            />
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter((v || "all") as UpgradeStatus | "all"); setCurrentPage(1) }}>
              <SelectTrigger className="w-full lg:w-48">
                <SelectValue placeholder="Upgrade status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={productFilter} onValueChange={(v) => { setProductFilter(v as typeof productFilter); setCurrentPage(1) }}>
              <SelectTrigger className="w-full lg:w-44">
                <SelectValue placeholder="Product" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All products</SelectItem>
                <SelectItem value="philtax">PHILTAX</SelectItem>
                <SelectItem value="cfm">CFM</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="cursor-pointer">
                    <div className="flex items-center gap-1">Client <ArrowUpDown className="size-3" /></div>
                  </TableHead>
                  <TableHead>Current PHILTAX</TableHead>
                  <TableHead>Current CFM</TableHead>
                  <TableHead>Planned PHILTAX</TableHead>
                  <TableHead>Planned CFM</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6}><Skeleton className="h-8 w-full" /></TableCell>
                    </TableRow>
                  ))
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <EmptyState icon={Inbox} title="No clients found" description="Try adjusting your filters." />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((c) => (
                    <TableRow
                      key={c.id}
                      className="cursor-pointer transition-colors hover:bg-muted/40"
                      onClick={() => setSearchParams({ selected: c.id })}
                    >
                      <TableCell className="font-medium text-foreground">{c.name}</TableCell>
                      <TableCell className="font-mono text-xs">{c.currentPhiltax}</TableCell>
                      <TableCell className="font-mono text-xs">{c.currentCfm}</TableCell>
                      <TableCell className="font-mono text-xs">{c.plannedPhiltax}</TableCell>
                      <TableCell className="font-mono text-xs">{c.plannedCfm}</TableCell>
                      <TableCell><StatusBadge tone={statusTone[c.status]}>{c.status}</StatusBadge></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing {paginated.length} of {filtered.length} clients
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
                    <PaginationLink isActive={currentPage === p} onClick={() => setCurrentPage(p)}>{p}</PaginationLink>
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
        open={!!selectedClient}
        onOpenChange={(open) => { if (!open) setSearchParams({}) }}
        title={selectedClient?.name || "Client Detail"}
        description={selectedClient?.id}
      >
        {selectedClient && (
          <div className="flex flex-col gap-4">
            <StatusBadge tone={statusTone[selectedClient.status]}>{selectedClient.status}</StatusBadge>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Current PHILTAX</span>
                <p className="font-mono font-medium">{selectedClient.currentPhiltax}</p>
              </div>
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Current CFM</span>
                <p className="font-mono font-medium">{selectedClient.currentCfm}</p>
              </div>
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Planned PHILTAX</span>
                <p className="font-mono font-medium">{selectedClient.plannedPhiltax}</p>
              </div>
              <div className="rounded-lg bg-muted/30 p-3">
                <span className="text-xs text-muted-foreground">Planned CFM</span>
                <p className="font-mono font-medium">{selectedClient.plannedCfm}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">Version History</span>
              <div className="flex flex-col gap-2">
                {selectedClient.history.map((h, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{h.product} {h.version}</span>
                      <span className="text-xs text-muted-foreground">{h.note}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{formatRelative(h.date)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">Notes</span>
              <p className="text-sm leading-relaxed text-foreground">{selectedClient.notes}</p>
            </div>
          </div>
        )}
      </DetailPanel>
    </div>
  )
}
