import { useMemo, useRef, useEffect } from "react"
import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SummaryCard } from "./summary-card"
import { LiveDot } from "@/components/shared/status-badge"
import { useMockQuery } from "@/hooks/use-mock-query"
import { useNotifications } from "@/hooks/use-notifications"
import { staggerContainer, staggerItem } from "@/lib/motion"
import {
  fetchCases,
  fetchPullRequests,
  fetchEmails,
  fetchActivities,
  fetchConnectionStatuses,
  getOpenCaseCount,
  getOpenPRCount,
  getUnreadEmailCount,
  getPendingReviewCount,
  formatRelative,
  type Activity
} from "@/lib/mock-api"
import { cases, pullRequests, emails, activities as initialActivities, connectionStatuses as initialStatuses } from "@/lib/mock-data"
import {
  Briefcase,
  GitPullRequest,
  Mail,
  Bot,
  RefreshCw,
  AlertTriangle,
  Zap,
  Activity as ActivityIcon,
  ChevronRight
} from "lucide-react"
import { cn } from "@/lib/utils"

const activityIcons: Record<Activity["type"], typeof AlertTriangle> = {
  case: Briefcase,
  pr: GitPullRequest,
  email: Mail,
  client: RefreshCw,
  ai: Bot,
  sync: ActivityIcon
}

// Mock weekly trend data for sparklines
const caseTrend = [4, 6, 5, 8, 7, 9, 10]
const prTrend = [8, 9, 11, 10, 12, 11, 13]

export function DashboardHub() {
  const { data: fetchedCases } = useMockQuery(fetchCases, [], { initialData: cases })
  const { data: fetchedPrs } = useMockQuery(fetchPullRequests, [], { initialData: pullRequests })
  const { data: fetchedEmails } = useMockQuery(fetchEmails, [], { initialData: emails })
  const { data: activities, loading: activityLoading } = useMockQuery(fetchActivities, [], { initialData: initialActivities })
  const { data: statuses, loading: statusLoading } = useMockQuery(fetchConnectionStatuses, [], { initialData: initialStatuses })

  const { pushNotification } = useNotifications()
  const previousActivityIds = useRef<Set<string>>(new Set())
  const previousStatuses = useRef<Record<string, string>>({})
  const initialActivityLoadRef = useRef(true)
  const initialStatusLoadRef = useRef(true)

  useEffect(() => {
    if (!activities) return
    const previousIds = previousActivityIds.current
    const newActivities = activities.filter((a) => !previousIds.has(a.id))
    if (!initialActivityLoadRef.current) {
      for (const activity of newActivities) {
        pushNotification({
          type: activity.type === "sync" ? "warning" : "info",
          message: activity.message,
        })
      }
    }
    initialActivityLoadRef.current = false
    previousActivityIds.current = new Set(activities.map((a) => a.id))
  }, [activities, pushNotification])

  useEffect(() => {
    if (!statuses) return
    const previous = previousStatuses.current
    const changed = statuses.filter((s) => previous[s.id] && previous[s.id] !== s.status)
    if (!initialStatusLoadRef.current) {
      for (const status of changed) {
        const isBad = status.status === "error" || status.status === "slow"
        pushNotification({
          type: isBad ? "warning" : "info",
          message: `${status.name} is now ${status.status}: ${status.message}`,
        })
      }
    }
    initialStatusLoadRef.current = false
    previousStatuses.current = Object.fromEntries(statuses.map((s) => [s.id, s.status]))
  }, [statuses, pushNotification])

  const openCases = fetchedCases ? getOpenCaseCount() : "-"
  const openPrs = fetchedPrs ? getOpenPRCount() : "-"
  const unreadEmails = fetchedEmails ? getUnreadEmailCount() : "-"
  const pendingReviews = fetchedPrs ? getPendingReviewCount() : "-"

  const alerts = useMemo(() => [
    { id: "a1", message: "PR #342 in reporting-engine is 3 days old", type: "warning" as const, to: "/prs" },
    { id: "a2", message: "Case #1101 is marked High Priority", type: "critical" as const, to: "/cases" },
    { id: "a3", message: "Outlook token expired 4 hours ago", type: "warning" as const, to: "/settings" }
  ], [])

  return (
    <motion.div
      className="flex flex-col gap-6"
      variants={staggerContainer}
      initial="initial"
      animate="animate"
    >
      {/* Priority Alerts — redesigned with border-left accent strips */}
      <motion.div variants={staggerItem} className="flex flex-col gap-4 rounded-xl border border-border/60 bg-card/50 p-5 shadow-sm backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-full bg-terracotta/15 text-terracotta">
            <AlertTriangle className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-heading text-sm font-semibold text-foreground">Priority Alerts</span>
            <span className="text-xs text-muted-foreground">{alerts.length} items need attention today</span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {alerts.map((alert) => (
            <Link
              key={alert.id}
              to={alert.to}
              className={cn(
                "group flex items-center gap-3 rounded-lg border border-border/40 bg-background/60 px-3 py-2.5 backdrop-blur-sm transition-colors hover:bg-muted/40",
                alert.type === "critical" && "border-l-[3px] border-l-rose dark:border-l-rose",
                alert.type === "warning" && "border-l-[3px] border-l-amber dark:border-l-amber"
              )}
            >
              <div className={cn(
                "relative flex size-2 shrink-0 rounded-full",
                alert.type === "critical" ? "bg-rose" : "bg-amber"
              )}>
                {alert.type === "critical" && (
                  <span className="absolute inset-0 inline-flex animate-ping rounded-full bg-rose opacity-50" />
                )}
              </div>
              <span className="text-sm text-foreground">{alert.message}</span>
              <ChevronRight className="ml-auto size-4 shrink-0 text-muted-foreground/60 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-muted-foreground" />
            </Link>
          ))}
        </div>
      </motion.div>

      {/* Summary Cards with sparklines and progress rings */}
      <motion.div variants={staggerItem} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Open Cases"
          value={openCases}
          icon={Briefcase}
          tone="moss"
          trend={`${openCases} need attention`}
          sparklineData={caseTrend}
        />
        <SummaryCard
          title="Open PRs"
          value={openPrs}
          icon={GitPullRequest}
          tone="teal"
          trend={`${openPrs} awaiting review`}
          sparklineData={prTrend}
        />
        <SummaryCard
          title="Unread Emails"
          value={unreadEmails}
          icon={Mail}
          tone="amber"
          trend={`${unreadEmails} since last check`}
          progressValue={typeof unreadEmails === "number" ? unreadEmails : 0}
          progressMax={20}
        />
        <SummaryCard
          title="Pending AI Reviews"
          value={pendingReviews}
          icon={Bot}
          tone="terracotta"
          trend="2 completed today"
          progressValue={typeof pendingReviews === "number" ? pendingReviews : 0}
          progressMax={5}
        />
      </motion.div>

      <motion.div variants={staggerItem} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="col-span-1 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="font-heading text-lg">Recent Activity</CardTitle>
              <span className="text-xs text-muted-foreground">Latest events across all integrations</span>
            </div>
            <Button variant="ghost" size="xs" render={<Link to="/settings" />} nativeButton={false}>
              View all
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              {activityLoading ? (
                Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)
              ) : (
                activities?.slice(0, 7).map((activity) => {
                  const Icon = activityIcons[activity.type]
                  return (
                    <div key={activity.id} className="group flex items-start gap-3 rounded-lg p-2 transition-colors hover:bg-muted/50">
                      <div className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                        activity.type === "case" && "bg-moss/15 text-moss",
                        activity.type === "pr" && "bg-teal/15 text-teal",
                        activity.type === "email" && "bg-amber/15 text-amber",
                        activity.type === "client" && "bg-terracotta/15 text-terracotta",
                        activity.type === "ai" && "bg-emerald/15 text-emerald",
                        activity.type === "sync" && "bg-secondary text-secondary-foreground"
                      )}>
                        <Icon className="size-4" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm text-foreground">{activity.message}</span>
                        <span className="text-xs text-muted-foreground/80">{formatRelative(activity.timestamp)}</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </CardContent>
        </Card>

        <div className="col-span-1 flex flex-col gap-6">
          {/* Quick Actions — polished with gradient backgrounds and crisp hover */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="justify-start gap-2 border-border/60 bg-gradient-to-r from-secondary/40 to-secondary/20 transition-all duration-200 hover:translate-x-0.5 hover:from-secondary/60 hover:to-secondary/30 hover:shadow-sm"
                render={<Link to="/prs" />}
                nativeButton={false}
              >
                <GitPullRequest className="size-4" />
                Go to Pull Requests
              </Button>
              <Button
                variant="outline"
                className="justify-start gap-2 border-border/60 bg-gradient-to-r from-secondary/40 to-secondary/20 transition-all duration-200 hover:translate-x-0.5 hover:from-secondary/60 hover:to-secondary/30 hover:shadow-sm"
                render={<Link to="/cases" />}
                nativeButton={false}
              >
                <Briefcase className="size-4" />
                Go to Cases
              </Button>
              <Button
                variant="outline"
                className="justify-start gap-2 border-border/60 bg-gradient-to-r from-secondary/40 to-secondary/20 transition-all duration-200 hover:translate-x-0.5 hover:from-secondary/60 hover:to-secondary/30 hover:shadow-sm"
                render={<Link to="/matrix" />}
                nativeButton={false}
              >
                <RefreshCw className="size-4" />
                Go to Client Matrix
              </Button>
              <Button
                variant="outline"
                className="justify-start gap-2 border-border/60 bg-gradient-to-r from-secondary/40 to-secondary/20 transition-all duration-200 hover:translate-x-0.5 hover:from-secondary/60 hover:to-secondary/30 hover:shadow-sm"
                render={<Link to="/ai-review" />}
                nativeButton={false}
              >
                <Zap className="size-4" />
                Run AI Review
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Connection Health</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {statusLoading ? (
                Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
              ) : (
                statuses?.map((status) => (
                  <div key={status.id} className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">{status.name}</span>
                      <span className="text-xs text-muted-foreground">{formatRelative(status.lastSync)}</span>
                    </div>
                    <LiveDot status={status.status === "healthy" ? "healthy" : status.status === "slow" ? "slow" : "error"} showLabel />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </motion.div>
  )
}
