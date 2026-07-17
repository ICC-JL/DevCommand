import { NavLink, useLocation } from "react-router-dom"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"
import { easeOutQuart } from "@/lib/motion"
import { Button } from "@/components/ui/button"
import {
  LayoutDashboard,
  Briefcase,
  GitPullRequest,
  GitMerge,
  Bot,
  Grid3X3,
  Mail,
  Settings,
  Menu,
  X
} from "lucide-react"
import { useState } from "react"

const navItems = [
  { path: "/", label: "Home", icon: LayoutDashboard, shortcut: "h" },
  { path: "/cases", label: "Cases", icon: Briefcase, shortcut: "c" },
  { path: "/prs", label: "PRs", icon: GitPullRequest, shortcut: "p" },
  { path: "/merged-prs", label: "Merged PRs", icon: GitMerge, shortcut: "g" },
  { path: "/ai-review", label: "AI Review", icon: Bot, shortcut: "r" },
  { path: "/matrix", label: "Matrix", icon: Grid3X3, shortcut: "m" },
  { path: "/emails", label: "Emails", icon: Mail, shortcut: "e" },
  { path: "/settings", label: "Settings", icon: Settings, shortcut: "s" }
]

export function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const toggleMobile = () => setMobileOpen((o) => !o)

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden [&_svg]:size-5"
        onClick={toggleMobile}
      >
        {mobileOpen ? <X /> : <Menu />}
      </Button>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-border bg-sidebar/95 backdrop-blur-md transition-transform duration-300 ease-in-out lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center gap-2 border-b border-sidebar-border px-5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-moss text-moss-foreground [&_svg]:size-5">
            <Bot />
          </div>
          <div className="flex flex-col">
            <span className="font-heading text-sm font-semibold leading-none text-sidebar-foreground">DevCommand</span>
            <span className="text-[10px] text-muted-foreground">Lead Dashboard</span>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "text-sidebar-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                {/* Active indicator: left-edge accent line */}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-bar"
                    className="absolute left-0 top-[calc(50%-0.75rem)] h-6 w-[3px] rounded-r-full bg-moss shadow-[0_0_8px_var(--accent-glow)]"
                    transition={{ duration: 0.2, ease: easeOutQuart }}
                  />
                )}
                {/* Subtle active background glow */}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-bg"
                    className="absolute inset-0 rounded-lg bg-moss/[0.08]"
                    transition={{ duration: 0.2, ease: easeOutQuart }}
                  />
                )}
                <div className={cn("relative z-10 transition-transform duration-200 group-hover:scale-110 [&_svg]:size-5", isActive ? "text-moss" : "text-muted-foreground group-hover:text-sidebar-accent-foreground")}>
                  <item.icon />
                </div>
                <span className="relative z-10 flex-1">{item.label}</span>
                <kbd className="relative z-10 hidden rounded bg-sidebar-accent/50 px-1.5 py-0.5 text-[10px] font-mono text-sidebar-foreground/70 group-hover:text-sidebar-accent-foreground xl:block">
                  g {item.shortcut}
                </kbd>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3 rounded-lg bg-secondary/50 px-3 py-2">
            <div className="size-8 rounded-full bg-terracotta/20 p-0.5">
              <div className="flex size-full items-center justify-center rounded-full bg-terracotta text-[10px] font-bold text-terracotta-foreground">
                JD
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-sidebar-foreground">Lead Dev</span>
              <span className="text-xs text-muted-foreground">Single User Mode</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
