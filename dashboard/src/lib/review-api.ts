import { getDb, exec, persist } from "./sqlite-db"

export interface ReviewRecord {
  id: number
  pr_number: number
  repo_name: string
  pr_title: string
  provider: string
  prompt_label: string
  result_summary: string
  critical: string
  major: string
  minor: string
  tokens_used: number
  full_result: string
  created_at: string
}

export interface CreateReviewInput {
  pr_number: number
  repo_name: string
  pr_title: string
  provider: string
  prompt_label: string
  result_summary: string
  critical?: string
  major?: string
  minor?: string
  tokens_used?: number
  full_result?: string
}

export async function getAllReviews(): Promise<ReviewRecord[]> {
  await getDb()
  const rows = exec("SELECT * FROM review_history ORDER BY created_at DESC") as unknown as ReviewRecord[]
  return rows
}

export async function createReview(input: CreateReviewInput): Promise<ReviewRecord> {
  await getDb()
  exec(
    `INSERT INTO review_history (pr_number, repo_name, pr_title, provider, prompt_label, result_summary, critical, major, minor, tokens_used, full_result, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
    [
      input.pr_number,
      input.repo_name,
      input.pr_title,
      input.provider,
      input.prompt_label,
      input.result_summary,
      input.critical ?? "",
      input.major ?? "",
      input.minor ?? "",
      input.tokens_used ?? 0,
      input.full_result ?? ""
    ]
  )
  await persist()
  const rows = exec("SELECT * FROM review_history ORDER BY id DESC LIMIT 1") as unknown as ReviewRecord[]
  return rows[0]
}

export async function deleteReview(id: number): Promise<void> {
  await getDb()
  exec("DELETE FROM review_history WHERE id = ?", [id])
  await persist()
}

export async function deleteAllReviews(): Promise<void> {
  await getDb()
  exec("DELETE FROM review_history")
  await persist()
}

export async function getReviewCount(): Promise<number> {
  await getDb()
  const rows = exec("SELECT COUNT(*) as cnt FROM review_history") as unknown as { cnt: number }[]
  return rows[0]?.cnt ?? 0
}
