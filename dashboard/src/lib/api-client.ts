const API_BASE = "/api"

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = "ApiError"
  }
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
    ...options,
  })

  if (res.status === 401) {
    throw new ApiError(401, "Unauthorized")
  }
  if (res.status === 403) {
    throw new ApiError(403, "Forbidden")
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new ApiError(res.status, `API ${res.status}: ${text}`)
  }

  if (res.status === 204) return undefined as T
  return res.json()
}

// ─── Auth ───

export interface MeResponse {
  id: string
  email: string
  displayName: string
  roles: string[]
  isActive: boolean
}

export async function getMe(): Promise<MeResponse> {
  return api<MeResponse>("/auth/me")
}

export async function login(email: string, password: string, rememberMe = true): Promise<MeResponse> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, rememberMe }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? "Login failed")
  }
  return data as MeResponse
}

export async function logout(): Promise<void> {
  await api<{ ok: boolean }>("/auth/logout", { method: "POST" })
}

// ─── Global settings (Lead only) ───

export interface GlobalSettingsDto {
  casesApiUrl?: string
  matrixApiUrl?: string
  viewerGitHubPat?: string
  viewerGitHubAccountType: string
  viewerGitHubOrg?: string
  activeAiProvider: string
  aiSystemPrompt?: string
  petSystemPrompt?: string
  kimiEndpoint?: string
  kimiApiKey?: string
  kimiModel?: string
  opencodeEndpoint?: string
  opencodeApiKey?: string
  opencodeModel?: string
  openrouterEndpoint?: string
  openrouterApiKey?: string
  openrouterModel?: string
  updatedAt?: string
}

export async function getGlobalSettings(): Promise<GlobalSettingsDto> {
  return api<GlobalSettingsDto>("/settings/global")
}

export async function saveGlobalSettings(settings: GlobalSettingsDto): Promise<GlobalSettingsDto> {
  return api<GlobalSettingsDto>("/settings/global", {
    method: "POST",
    body: JSON.stringify(settings),
  })
}

// ─── Per-user preferences (all roles) ───

export interface PreferencesDto {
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

export async function getPreferences(): Promise<PreferencesDto> {
  return api<PreferencesDto>("/settings/preferences")
}

export async function savePreferences(settings: PreferencesDto): Promise<PreferencesDto> {
  return api<PreferencesDto>("/settings/preferences", {
    method: "POST",
    body: JSON.stringify(settings),
  })
}

// ─── Per-user integrations (Lead + Dev) ───

export interface IntegrationsDto {
  githubPat?: string
  githubAccountType: string
  githubOrg?: string
  casesApiKey?: string
  updatedAt?: string
}

export async function getIntegrations(): Promise<IntegrationsDto> {
  return api<IntegrationsDto>("/settings/integrations")
}

export async function saveIntegrations(settings: IntegrationsDto): Promise<IntegrationsDto> {
  return api<IntegrationsDto>("/settings/integrations", {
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

// ─── Pet Chat ───

export interface PetChatMessage {
  role: "user" | "assistant" | "system"
  content: string
}

export interface PetChatRequest {
  message: string
  history: PetChatMessage[]
}

export interface PetChatResponse {
  reply?: string
  error?: string
}

export async function sendPetChatMessage(req: PetChatRequest): Promise<PetChatResponse> {
  return api<PetChatResponse>("/pet-chat/", {
    method: "POST",
    body: JSON.stringify(req),
  })
}

// ─── User management (Lead only) ───

export interface UserDto {
  id: string
  email: string
  displayName: string
  isActive: boolean
  createdAt: string
  roles: string[]
}

export interface CreateUserDto {
  email: string
  password: string
  displayName?: string
  role?: string
}

export interface UpdateUserDto {
  displayName?: string
  role?: string
  isActive?: boolean
}

export async function getUsers(): Promise<UserDto[]> {
  return api<UserDto[]>("/users/")
}

export async function createUser(dto: CreateUserDto): Promise<UserDto> {
  return api<UserDto>("/users/", { method: "POST", body: JSON.stringify(dto) })
}

export async function updateUser(id: string, dto: UpdateUserDto): Promise<UserDto> {
  return api<UserDto>(`/users/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(dto) })
}

export async function resetUserPassword(id: string, newPassword: string): Promise<void> {
  await api<{ ok: boolean }>(`/users/${encodeURIComponent(id)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ newPassword }),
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
  userId: string
  reviewedBy: string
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
