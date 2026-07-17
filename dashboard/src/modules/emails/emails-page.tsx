import { useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SearchInput } from "@/components/shared/search-input"
import { useMockQuery } from "@/hooks/use-mock-query"
import { fetchEmails, formatRelative, type Email, type EmailFolder } from "@/lib/mock-api"
import { emails as initialEmails, getUnreadEmailCount } from "@/lib/mock-data"
import { Mail, ExternalLink, Inbox, Send, FileText, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"

const folders: { value: EmailFolder; label: string; icon: typeof Inbox }[] = [
  { value: "Inbox", label: "Inbox", icon: Inbox },
  { value: "Sent", label: "Sent", icon: Send },
  { value: "Drafts", label: "Drafts", icon: FileText },
  { value: "Trash", label: "Trash", icon: Trash2 }
]

export function EmailsPage() {
  const [folder, setFolder] = useState<EmailFolder>("Inbox")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Email | null>(null)

  const { data: emails, loading } = useMockQuery(() => fetchEmails(folder), [folder], { initialData: initialEmails.filter((e) => e.folder === folder) })

  const filtered = useMemo(() => {
    if (!emails) return []
    if (!search) return emails
    const q = search.toLowerCase()
    return emails.filter((e) => e.subject.toLowerCase().includes(q) || e.sender.toLowerCase().includes(q) || e.preview.toLowerCase().includes(q))
  }, [emails, search])

  const unread = getUnreadEmailCount()

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="font-heading text-lg">Outlook</CardTitle>
              {unread > 0 && <Badge variant="secondary">{unread} unread</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Tabs value={folder} onValueChange={(v) => setFolder(v as EmailFolder)}>
            <TabsList className="w-full justify-start">
              {folders.map((f) => (
                <TabsTrigger key={f.value} value={f.value} className="gap-2">
                  <f.icon className="size-4" />
                  <span className="hidden sm:inline">{f.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <SearchInput
            placeholder="Search emails..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full lg:w-80"
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="col-span-1 flex max-h-[600px] flex-col gap-2 overflow-y-auto rounded-xl border border-border p-2">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
              ) : filtered.length === 0 ? (
                <div className="flex flex-1 items-center justify-center p-6">
                  <p className="text-sm text-muted-foreground">No emails in this folder.</p>
                </div>
              ) : (
                filtered.map((email) => (
                  <button
                    key={email.id}
                    onClick={() => setSelected(email)}
                    className={cn(
                      "flex flex-col gap-1 rounded-lg border border-transparent p-3 text-left transition-colors hover:bg-muted/50",
                      selected?.id === email.id && "border-border bg-card",
                      email.unread && "bg-secondary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn("text-sm", email.unread ? "font-bold text-foreground" : "text-muted-foreground")}>
                        {email.sender}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatRelative(email.receivedAt)}</span>
                    </div>
                    <span className={cn("text-sm", email.unread && "font-semibold")}>{email.subject}</span>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{email.preview}</p>
                  </button>
                ))
              )}
            </div>

            <div className="col-span-1 lg:col-span-2">
              {selected ? (
                <Card className="h-full">
                  <CardHeader className="border-b border-border pb-4">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between">
                        <h2 className={cn("font-heading text-xl", selected.unread && "font-bold")}>{selected.subject}</h2>
                        <Button variant="ghost" size="icon-sm">
                          <ExternalLink className="size-4" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <div className="flex size-8 items-center justify-center rounded-full bg-moss/15 text-moss">
                          <span className="text-xs font-bold">{selected.sender.split(" ").map((n) => n[0]).join("")}</span>
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium">{selected.sender}</span>
                          <span className="text-xs text-muted-foreground">{formatRelative(selected.receivedAt)}</span>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div
                      className="prose prose-sm max-w-none text-foreground"
                      dangerouslySetInnerHTML={{ __html: selected.body }}
                    />
                  </CardContent>
                </Card>
              ) : (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full bg-secondary">
                    <Mail className="size-6 text-muted-foreground" />
                  </div>
                  <p className="font-heading text-base font-medium">Select an email to read</p>
                  <p className="text-sm text-muted-foreground">Read-only preview from Outlook</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
