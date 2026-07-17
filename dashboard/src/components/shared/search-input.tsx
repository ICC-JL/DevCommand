import { Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"

interface SearchInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  wrapperClassName?: string
}

export function SearchInput({ className, wrapperClassName, ...props }: SearchInputProps) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center [&_svg]:size-4 [&_svg]:text-muted-foreground">
        <Search />
      </div>
      <Input
        className={cn("h-9 rounded-full border-border bg-card pl-9 text-sm shadow-sm transition-all focus-visible:ring-primary/30", className)}
        {...props}
      />
    </div>
  )
}
