import { useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { motion } from "framer-motion"
import { Sidebar } from "./sidebar"
import { TopBar } from "./top-bar"
import { GlobalSearch } from "./global-search"
import { AmbientCharacter } from "@/components/animations/ambient-character"
import { FloatingPet } from "@/components/pet/floating-pet"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { fadeRise, pageTransition } from "@/lib/motion"

export function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const location = useLocation()

  useKeyboardShortcuts({
    onSearch: () => setSearchOpen(true)
  })

  const handleRefresh = () => {
    if (refreshing) return
    setRefreshing(true)
    setTimeout(() => window.location.reload(), 450)
  }

  return (
    <TooltipProvider delay={100}>
      <div className="relative min-h-svh bg-background">
        <AmbientCharacter />
        <Sidebar />
        <div className="flex min-h-svh flex-col lg:pl-60">
          <TopBar onSearchOpen={() => setSearchOpen(true)} onRefresh={handleRefresh} refreshing={refreshing} />
          <main className="relative z-10 flex-1 p-4 lg:p-6">
            <div className="mx-auto max-w-7xl">
              <motion.div
                key={location.pathname}
                variants={fadeRise}
                initial="initial"
                animate="animate"
                transition={pageTransition}
              >
                <Outlet />
              </motion.div>
            </div>
          </main>
        </div>
        <FloatingPet />
        <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
        <Toaster position="bottom-right" />
      </div>
    </TooltipProvider>
  )
}
