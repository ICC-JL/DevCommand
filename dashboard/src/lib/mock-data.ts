import { format, subDays, subHours, subMinutes } from "date-fns"

export type CaseStatus = "Open" | "In Progress" | "Pending" | "Resolved" | "Closed"
export type CasePriority = "Low" | "Medium" | "High" | "Critical"

export interface Case {
  id: string
  title: string
  client: string
  status: CaseStatus
  priority: CasePriority
  assignedTo: string
  lastUpdated: Date
  description: string
  history: { date: Date; action: string; by: string }[]
}

export type PRStatus = "Open" | "Draft" | "Closed" | "Merged"
export type ReviewStatus = "Approved" | "Changes Requested" | "Pending" | "No Reviewer"

export interface PullRequest {
  id: string
  number: number
  repo: string
  title: string
  author: string
  branch: string
  createdAt: Date
  status: PRStatus
  reviewStatus: ReviewStatus
  checksStatus: "Passing" | "Failing" | "Pending" | "Skipped"
  description: string
  changedFiles: { name: string; additions: number; deletions: number }[]
  comments: number
  reviewers: string[]
  isNew?: boolean
}

export type UpgradeStatus = "Up to Date" | "Upgrade Planned" | "Upgrade Overdue" | "Version Gap"

export interface Client {
  id: string
  name: string
  currentPhiltax: string
  currentCfm: string
  plannedPhiltax: string
  plannedCfm: string
  status: UpgradeStatus
  lastUpdated: Date
  history: { date: Date; version: string; product: string; note: string }[]
  notes: string
}

export type EmailFolder = "Inbox" | "Sent" | "Drafts" | "Trash"

export interface Email {
  id: string
  sender: string
  subject: string
  receivedAt: Date
  preview: string
  body: string
  folder: EmailFolder
  unread: boolean
}

export type ActivityType = "case" | "pr" | "email" | "client" | "ai" | "sync"

export interface Activity {
  id: string
  type: ActivityType
  message: string
  timestamp: Date
}

export type NotificationType = "success" | "warning" | "error" | "info"

export interface Notification {
  id: string
  type: NotificationType
  message: string
  timestamp: Date
  read: boolean
}

export type ConnectionState = "healthy" | "error" | "slow"

export interface ConnectionStatus {
  id: string
  name: string
  status: ConnectionState
  lastSync: Date
  message: string
}

export interface AIProvider {
  id: string
  name: string
  key: string
  endpoint: string
  active: boolean
  model?: string
}

export interface Prompt {
  id: string
  name: string
  content: string
  default?: boolean
}

export interface ReviewResult {
  id: string
  prId: string
  provider: string
  prompt: string
  timestamp: Date
  summary: string
  critical: string[]
  major: string[]
  minor: string[]
  tokens?: number
}

const clients = [
  "Acme Corp", "Globex", "Soylent Corp", "Initech", "Umbrella", "Massive Dynamic",
  "Stark Ind", "Wayne Ent", "Cyberdyne", "Hooli", "Pied Piper", "Aviato",
  "Dunder Mifflin", "Prestige Worldwide", "Vandelay Ind", "Oceanic Air", "Aperture",
  "Black Mesa", "Tyrell Corp", "Weyland-Yutani"
]

const people = [
  "Alex Rivera", "Jordan Chen", "Taylor Kim", "Morgan Patel", "Casey Brooks",
  "Riley Park", "Quinn Foster", "Avery Hayes", "Samir Khan", "Dakota Lee"
]

const caseTitles = [
  "PHILTAX calculation mismatch on deferred accounts",
  "CFM sync failing after midnight batch job",
  "Client unable to generate Q2 compliance report",
  "Validation error on multi-currency entries",
  "Request: add custom field to client matrix",
  "Performance degradation on case list search",
  "Email notifications not firing for high priority cases",
  "Azure AD token refresh loop in integration service",
  "Duplicate case entries from legacy API migration",
  "Outage: Outlook Graph connection intermittent",
  "Report export timing out for large date ranges",
  "Need training session for new client onboarding",
  "Audit log showing incorrect user timestamps",
  "Mobile layout breaking on case detail panel",
  "Data discrepancy between Cases API and Matrix",
  "PR #342 requires review before merge",
  "Security scan flagged outdated dependency",
  "Backup job failed twice this week",
  "New repo created for Acumatica connector",
  "Client requesting version rollback plan"
]

const statuses: CaseStatus[] = ["Open", "In Progress", "Pending", "Resolved", "Closed"]
const priorities: CasePriority[] = ["Low", "Medium", "High", "Critical"]
const repos = ["platform-core", "acumatica-connector", "client-portal", "reporting-engine", "auth-service", "api-gateway"]
const branches = ["feature/TAX-2026", "bugfix/CFM-sync", "main", "release/v3.2", "hotfix/audit-log", "develop"]

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function randDate(maxDaysAgo = 30, maxHoursAgo = 0): Date {
  const days = Math.floor(Math.random() * maxDaysAgo)
  const hours = Math.floor(Math.random() * (maxHoursAgo || 24))
  return subHours(subDays(new Date(), days), hours)
}

function randomDateBetween(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
}

export const cases: Case[] = Array.from({ length: 30 }, (_, i) => {
  const status = pick(statuses)
  const priority = pick(priorities)
  const client = pick(clients)
  const title = caseTitles[i % caseTitles.length] + (i > 19 ? ` (#${i})` : "")
  const updated = randDate(14)
  const created = randomDateBetween(subDays(updated, 30), updated)
  return {
    id: `CASE-${1000 + i}`,
    title,
    client,
    status,
    priority,
    assignedTo: pick(people),
    lastUpdated: updated,
    description: `The client ${client} reported an issue related to ${title.toLowerCase()}. This case was created on ${format(created, "PP")} and last updated by the assigned engineer.`,
    history: [
      { date: created, action: "Case created", by: "System" },
      { date: randomDateBetween(created, updated), action: `Status changed to ${status}`, by: pick(people) },
      { date: updated, action: "Last activity recorded", by: pick(people) }
    ]
  }
})

export const pullRequests: PullRequest[] = Array.from({ length: 25 }, (_, i) => {
  const createdAt = randDate(10, 72)
  const status = pick(["Open", "Open", "Open", "Draft", "Closed"] as PRStatus[])
  const reviewStatus = pick(["Approved", "Changes Requested", "Pending", "Pending", "No Reviewer"] as ReviewStatus[])
  const checksStatus = pick(["Passing", "Passing", "Passing", "Failing", "Pending"] as const)
  const repo = pick(repos)
  const title = caseTitles[i % caseTitles.length]
  return {
    id: `PR-${2000 + i}`,
    number: 300 + i,
    repo,
    title: `${title} [${repo}]`,
    author: pick(people),
    branch: pick(branches),
    createdAt,
    status,
    reviewStatus,
    checksStatus,
    description: `This PR addresses ${title.toLowerCase()} in the ${repo} repository. Changes include updates to the service layer and additional unit tests.`,
    changedFiles: Array.from({ length: Math.floor(Math.random() * 5) + 1 }, (_, j) => ({
      name: `src/${repo}/${["index.ts", "utils.ts", "service.ts", "types.ts", "test.ts"][j] || "config.ts"}`,
      additions: Math.floor(Math.random() * 200) + 10,
      deletions: Math.floor(Math.random() * 80)
    })),
    comments: Math.floor(Math.random() * 12),
    reviewers: Array.from({ length: Math.floor(Math.random() * 3) + 1 }, () => pick(people)),
    isNew: i < 3
  }
})

export const clientsMatrix: Client[] = Array.from({ length: 20 }, (_, i) => {
  const status = pick(["Up to Date", "Up to Date", "Upgrade Planned", "Upgrade Overdue", "Version Gap"] as UpgradeStatus[])
  return {
    id: `CLI-${3000 + i}`,
    name: clients[i],
    currentPhiltax: `2025.${Math.floor(Math.random() * 4) + 1}.0`,
    currentCfm: `2024.${Math.floor(Math.random() * 6) + 1}.0`,
    plannedPhiltax: `2026.${Math.floor(Math.random() * 2) + 1}.0`,
    plannedCfm: `2025.${Math.floor(Math.random() * 4) + 1}.0`,
    status,
    lastUpdated: randDate(5),
    history: Array.from({ length: 4 }, (_, j) => ({
      date: subDays(new Date(), j * 90 + Math.floor(Math.random() * 30)),
      version: `202${5 - Math.floor(j / 2)}.${Math.floor(Math.random() * 6) + 1}.0`,
      product: pick(["PHILTAX", "CFM"]),
      note: pick(["Deployed", "Patch applied", "Upgrade scheduled", "Rollback tested"])
    })),
    notes: `${clients[i]} is on a standard support plan. Next quarterly review is scheduled for next month.`
  }
})

const emailBodies = [
  "Please review the attached compliance report and let me know if any adjustments are needed before end of week.",
  "The latest batch job completed successfully. Logs are available in the usual location.",
  "Can we schedule a quick sync on the Acumatica connector migration?",
  "Urgent: PHILTAX calculation issue reported by Acme Corp support team.",
  "Here are the updated API credentials for the staging environment.",
  "Reminder: quarterly review for Globex is due tomorrow.",
  "The PR for the reporting engine has been approved and merged.",
  "Outage postmortem notes are ready for review.",
  "New security advisory affects one of our dependencies. See link.",
  "Client feedback on the new dashboard layout is very positive."
]

export const emails: Email[] = Array.from({ length: 20 }, (_, i) => {
  const body = emailBodies[i % emailBodies.length]
  return {
    id: `EML-${4000 + i}`,
    sender: pick(people),
    subject: i < 5 ? `Re: ${emailBodies[i % emailBodies.length].split(" ").slice(0, 4).join(" ")}` : emailBodies[i % emailBodies.length].split(". ")[0],
    receivedAt: subMinutes(new Date(), i * 45 + Math.floor(Math.random() * 30)),
    preview: body.slice(0, 100) + (body.length > 100 ? "..." : ""),
    body: `<p>Hi,</p><p>${body}</p><p>Thanks,<br>${pick(people)}</p>`,
    folder: "Inbox",
    unread: i < 7
  }
})

export const activities: Activity[] = [
  { id: "a1", type: "pr", message: "PR #342 opened in reporting-engine", timestamp: subMinutes(new Date(), 12) },
  { id: "a2", type: "case", message: "Case #1101 priority raised to High", timestamp: subMinutes(new Date(), 28) },
  { id: "a3", type: "email", message: "New email from Alex Rivera", timestamp: subMinutes(new Date(), 45) },
  { id: "a4", type: "client", message: "Globex PHILTAX version changed to 2026.1.0", timestamp: subHours(new Date(), 2) },
  { id: "a5", type: "ai", message: "AI Review completed for PR #338", timestamp: subHours(new Date(), 3) },
  { id: "a6", type: "sync", message: "Outlook sync completed with 3 new emails", timestamp: subHours(new Date(), 4) },
  { id: "a7", type: "pr", message: "PR #340 approved by Morgan Patel", timestamp: subHours(new Date(), 5) },
  { id: "a8", type: "case", message: "Case #1098 resolved by Casey Brooks", timestamp: subHours(new Date(), 6) },
  { id: "a9", type: "sync", message: "GitHub PR list refreshed: 2 new", timestamp: subHours(new Date(), 8) },
  { id: "a10", type: "client", message: "Umbrella upgrade status changed to Overdue", timestamp: subHours(new Date(), 10) }
]

export const notifications: Notification[] = [
  { id: "n1", type: "info", message: "New PR opened: #342 reporting-engine", timestamp: subMinutes(new Date(), 5), read: false },
  { id: "n2", type: "warning", message: "Case #1101 marked High priority", timestamp: subMinutes(new Date(), 20), read: false },
  { id: "n3", type: "info", message: "3 unread emails from today", timestamp: subHours(new Date(), 1), read: false },
  { id: "n4", type: "success", message: "Cases API sync completed", timestamp: subHours(new Date(), 2), read: true },
  { id: "n5", type: "error", message: "Outlook connection slow (>5s)", timestamp: subHours(new Date(), 3), read: true }
]

export const connectionStatuses: ConnectionStatus[] = [
  { id: "cases", name: "Cases API", status: "healthy", lastSync: subMinutes(new Date(), 5), message: "Connected" },
  { id: "github", name: "GitHub", status: "healthy", lastSync: subMinutes(new Date(), 2), message: "Connected" },
  { id: "kimi", name: "Kimi AI", status: "healthy", lastSync: subHours(new Date(), 1), message: "Connected" },
  { id: "opencode", name: "OpenCode Go", status: "slow", lastSync: subHours(new Date(), 2), message: "Response time >4s" },
  { id: "openrouter", name: "OpenRouter", status: "healthy", lastSync: subMinutes(new Date(), 30), message: "Connected" },
  { id: "outlook", name: "Outlook", status: "error", lastSync: subHours(new Date(), 4), message: "Token expired" }
]

export const aiProviders: AIProvider[] = [
  { id: "kimi", name: "Kimi", key: "km-••••••••••••••••", endpoint: "https://api.kimi.com/coding/v1", active: true, model: "kimi-for-coding" },
  { id: "opencode", name: "OpenCode Go", key: "oc-••••••••••••••••", endpoint: "https://api.opencode.ai/v1", active: false, model: "opencode-go" },
  { id: "openrouter", name: "OpenRouter", key: "or-••••••••••••••••", endpoint: "https://openrouter.ai/api/v1", active: true, model: "anthropic/claude-3.5-sonnet" }
]

export const prompts: Prompt[] = [
  { id: "p1", name: "General Review", content: "Review this PR for code quality, bugs, and maintainability. Provide actionable feedback.", default: true },
  { id: "p2", name: "Security Focus", content: "Analyze this PR for security issues, injection risks, auth flaws, and secret leaks." },
  { id: "p3", name: "Performance Focus", content: "Identify performance bottlenecks, unnecessary re-renders, N+1 queries, and memory leaks." },
  { id: "p4", name: "Acumatica Best Practices", content: "Check this PR against Acumatica framework conventions, ERP patterns, and integration guidelines." }
]

export const reviewHistory: ReviewResult[] = [
  {
    id: "r1",
    prId: "PR-2005",
    provider: "Kimi",
    prompt: "General Review",
    timestamp: subHours(new Date(), 3),
    summary: "Clean refactor with good separation of concerns. One minor naming issue.",
    critical: [],
    major: ["Consider extracting the helper into a shared utility."],
    minor: ["Variable name `x` is too short."],
    tokens: 1240
  },
  {
    id: "r2",
    prId: "PR-2008",
    provider: "OpenRouter",
    prompt: "Security Focus",
    timestamp: subHours(new Date(), 8),
    summary: "One moderate security concern in the auth middleware path.",
    critical: [],
    major: ["Missing rate limiting on the public endpoint."],
    minor: ["Error messages leak internal implementation details."],
    tokens: 3420
  }
]

export const initialSettings = {
  casesApiUrl: "https://internal-api.local/cases",
  casesApiKey: "",
  matrixApiUrl: "https://internal-api.local/matrix",
  githubOrg: "acme-corp-engineering",
  githubPat: "ghp-••••••••••••••••",
  outlookTenant: "common",
  outlookClientId: "",
  defaultLanding: "home",
  refreshCases: 5,
  refreshPrs: 2,
  refreshEmails: 3,
  notifications: {
    newPr: true,
    newCase: true,
    newEmail: false,
    syncFailure: true
  }
}

export function getUnreadEmailCount(): number {
  return emails.filter((e) => e.unread).length
}

export function getOpenCaseCount(): number {
  return cases.filter((c) => c.status === "Open" || c.status === "In Progress").length
}

export function getOpenPRCount(): number {
  return pullRequests.filter((p) => p.status === "Open").length
}

export function getPendingReviewCount(): number {
  return reviewHistory.filter((r) => r.timestamp > subDays(new Date(), 1)).length + 1
}

export function getAgingColor(date: Date): "green" | "yellow" | "red" {
  const days = (new Date().getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
  if (days < 1) return "green"
  if (days <= 3) return "yellow"
  return "red"
}

export function getClientStatusColor(status: UpgradeStatus): "green" | "yellow" | "red" | "blue" {
  switch (status) {
    case "Up to Date": return "green"
    case "Upgrade Planned": return "yellow"
    case "Upgrade Overdue": return "red"
    case "Version Gap": return "blue"
    default: return "yellow"
  }
}

export function getConnectionStatusColor(status: ConnectionState): "green" | "yellow" | "red" {
  switch (status) {
    case "healthy": return "green"
    case "slow": return "yellow"
    case "error": return "red"
    default: return "green"
  }
}

export function formatRelative(date: Date): string {
  const minutes = Math.floor((new Date().getTime() - date.getTime()) / (1000 * 60))
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`
  return format(date, "MMM d")
}

export function formatDateTime(date: Date): string {
  return format(date, "MMM d, yyyy h:mm a")
}

export function formatDate(date: Date): string {
  return format(date, "MMM d, yyyy")
}
