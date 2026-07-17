// import type { PullRequest } from "./mock-data"

const API_BASE = "/api"

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`API ${res.status}: ${text}`)
  }
  return res.json()
}

// ─── Settings ───

export interface SettingsDto {
  casesApiUrl?: string
  casesApiKey?: string
  matrixApiUrl?: string
  githubAccountType?: string
  githubOrg?: string
  githubPat?: string
  outlookTenant?: string
  outlookClientId?: string
  kimiEndpoint?: string
  kimiApiKey?: string
  kimiModel?: string
  opencodeEndpoint?: string
  opencodeApiKey?: string
  openrouterEndpoint?: string
  openrouterApiKey?: string
  openrouterModel?: string
  refreshCases: number
  refreshPrs: number
  refreshEmails: number
  notificationsNewPr: boolean
  notificationsNewCase: boolean
  notificationsNewEmail: boolean
  notificationsSyncFailure: boolean
  defaultLanding: string
  ambientCharacter: string
  fontStyle: string
  theme: string
  updatedAt?: string
}

export async function getSettings(): Promise<SettingsDto> {
  return api<SettingsDto>("/settings/")
}

export async function saveSettings(settings: SettingsDto): Promise<SettingsDto> {
  return api<SettingsDto>("/settings/", {
    method: "POST",
    body: JSON.stringify(settings),
  })
}

export async function testConnection(type: string): Promise<{ ok: boolean; message: string }> {
  return api<{ ok: boolean; message: string }>("/settings/test-connection", {
    method: "POST",
    body: JSON.stringify({ type }),
  })
}

// ─── AI Review ───

export interface ReviewPullRequestDto {
  prNumber: number
  repo: string
  title: string
  diffPatches: string[]
  rules?: string
}

export interface ReviewPullRequestResult {
  summary: string
  critical: string[]
  major: string[]
  minor: string[]
  tokensUsed: number
  error?: string
}

export async function reviewPullRequest(dto: ReviewPullRequestDto): Promise<ReviewPullRequestResult> {
  return api<ReviewPullRequestResult>("/ai-review/", {
    method: "POST",
    body: JSON.stringify(dto),
  })
}

// ─── Review History (Backend) ───

export interface BackendReviewRecord {
  id: number
  prNumber: number
  repoName: string
  prTitle: string
  provider: string
  promptLabel: string
  resultSummary: string
  critical?: string
  major?: string
  minor?: string
  tokensUsed: number
  fullResult?: string
  createdAt: string
}

export interface CreateBackendReviewDto {
  prNumber: number
  repoName: string
  prTitle: string
  provider: string
  promptLabel: string
  resultSummary: string
  critical?: string
  major?: string
  minor?: string
  tokensUsed: number
  fullResult?: string
}

export async function getBackendReviewHistory(): Promise<BackendReviewRecord[]> {
  return api<BackendReviewRecord[]>("/review-history/")
}

export async function createBackendReview(dto: CreateBackendReviewDto): Promise<BackendReviewRecord> {
  return api<BackendReviewRecord>("/review-history/", {
    method: "POST",
    body: JSON.stringify(dto),
  })
}

export async function deleteBackendReview(id: number): Promise<void> {
  await api(`/review-history/${id}`, { method: "DELETE" })
}

export async function clearBackendReviewHistory(): Promise<void> {
  await api("/review-history/", { method: "DELETE" })
}

// ─── GitHub ───

export interface GitHubRepo {
  name: string
  owner: string
  isAdmin: boolean
}

export interface GitHubPullRequest {
  number: number
  title: string
  author: string
  branch: string
  createdAt: string
  status: string
  description: string
  changedFiles: { name: string; additions: number; deletions: number; patch?: string }[]
  comments: number
  reviewers: string[]
  checksStatus: string
  htmlUrl: string
  repo: string
  mergedAt?: string
  closedAt?: string
  merged?: boolean
}

export interface GitHubPullRequestDetail {
  number: number
  title: string
  author: string
  branch: string
  createdAt: string
  status: string
  description: string
  changedFiles: { name: string; additions: number; deletions: number; patch?: string }[]
  comments: number
  reviewers: string[]
  checksStatus: string
  htmlUrl: string
}

export async function getGitHubRepos(): Promise<GitHubRepo[]> {
  return api<GitHubRepo[]>("/github/repos")
}

export async function getGitHubPullRequests(owner: string, repo: string): Promise<GitHubPullRequest[]> {
  return api<GitHubPullRequest[]>(`/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`)
}

export async function getGitHubPullRequestDetail(owner: string, repo: string, number: number): Promise<GitHubPullRequestDetail> {
  return api<GitHubPullRequestDetail>(`/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}`)
}

export async function getGitHubMergedPullRequests(owner: string, repo: string): Promise<GitHubPullRequest[]> {
  return api<GitHubPullRequest[]>(`/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/merged`)
}

// ─── Legacy mocks (kept for modules not yet wired) ───

export * from "./mock-api"
