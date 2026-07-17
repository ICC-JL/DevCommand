import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator
} from "@/components/ui/command"
import { searchAll } from "@/lib/mock-api"
import { Briefcase, GitPullRequest, Grid3X3, Mail } from "lucide-react"

interface GlobalSearchProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const typeIcons: Record<string, React.ReactNode> = {
  case: <Briefcase />,
  pr: <GitPullRequest />,
  client: <Grid3X3 />,
  email: <Mail />
}

const typeRoutes: Record<string, string> = {
  case: "/cases",
  pr: "/prs",
  client: "/matrix",
  email: "/emails"
}

export function GlobalSearch({ open, onOpenChange }: GlobalSearchProps) {
  const [query, setQuery] = useState("")
  const navigate = useNavigate()

  const results = useMemo(() => {
    if (query.length < 2) return []
    return searchAll(query)
  }, [query])

  const grouped = useMemo(() => {
    const groups: Record<string, typeof results> = {}
    for (const r of results) {
      if (!groups[r.type]) groups[r.type] = []
      groups[r.type].push(r)
    }
    return groups
  }, [results])

  const handleSelect = (type: string, id: string) => {
    onOpenChange(false)
    setQuery("")
    navigate(`${typeRoutes[type]}?selected=${id}`)
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Global Search" description="Search across cases, PRs, clients and emails">
      <Command className="bg-popover">
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Search cases, PRs, clients, emails..."
        />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          {query.length >= 2 && Object.entries(grouped).map(([type, items], idx, arr) => (
            <div key={type}>
              <CommandGroup heading={type.charAt(0).toUpperCase() + type.slice(1)} >
                {items.map((item) => (
                  <CommandItem
                    key={item.id}
                    onSelect={() => handleSelect(type, item.id)}
                    className="gap-2"
                  >
                    {typeIcons[type]}
                    <div className="flex flex-col">
                      <span className="font-medium">{item.title}</span>
                      <span className="text-xs text-muted-foreground">{item.subtitle}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
              {idx < arr.length - 1 && <CommandSeparator />}
            </div>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
