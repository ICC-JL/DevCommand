import { Suspense, lazy } from "react"
import { BrowserRouter, Routes, Route } from "react-router-dom"
import { MotionConfig } from "framer-motion"
import { ThemeProvider } from "@/components/theme-provider"
import { NotificationsProvider } from "@/hooks/use-notifications"
import { useFontPreference } from "@/hooks/use-font-preference"
import { AppShell } from "@/components/layout/app-shell"

const DashboardHub = lazy(() => import("@/modules/hub/dashboard-hub").then((m) => ({ default: m.DashboardHub })))
const CasesPage = lazy(() => import("@/modules/cases/cases-page").then((m) => ({ default: m.CasesPage })))
const PRsPage = lazy(() => import("@/modules/prs/prs-page").then((m) => ({ default: m.PRsPage })))
const MergedPRsPage = lazy(() => import("@/modules/merged-prs/merged-prs-page").then((m) => ({ default: m.MergedPRsPage })))
const AIReviewPage = lazy(() => import("@/modules/ai-review/ai-review-page").then((m) => ({ default: m.AIReviewPage })))
const MatrixPage = lazy(() => import("@/modules/matrix/matrix-page").then((m) => ({ default: m.MatrixPage })))
const EmailsPage = lazy(() => import("@/modules/emails/emails-page").then((m) => ({ default: m.EmailsPage })))
const SettingsPage = lazy(() => import("@/modules/settings/settings-page").then((m) => ({ default: m.SettingsPage })))

function PageLoader() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
    </div>
  )
}

export function App() {
  useFontPreference()
  return (
    <ThemeProvider defaultTheme="light" storageKey="devcommand-theme">
      <MotionConfig reducedMotion="user">
        <NotificationsProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<AppShell />}>
                  <Route index element={<DashboardHub />} />
                  <Route path="cases" element={<CasesPage />} />
                  <Route path="prs" element={<PRsPage />} />
                  <Route path="merged-prs" element={<MergedPRsPage />} />
                  <Route path="ai-review" element={<AIReviewPage />} />
                  <Route path="matrix" element={<MatrixPage />} />
                  <Route path="emails" element={<EmailsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </NotificationsProvider>
      </MotionConfig>
    </ThemeProvider>
  )
}

export default App
