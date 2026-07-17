import { getDb, exec, persist } from "./sqlite-db"

export interface RepoRule {
  id: number
  repo_name: string
  label: string
  rules: string
  is_default: number
  created_at: string
  updated_at: string
}

export interface CreateRepoRuleInput {
  repo_name: string
  label: string
  rules: string
  is_default?: boolean
}

export interface UpdateRepoRuleInput {
  id: number
  repo_name?: string
  label?: string
  rules?: string
  is_default?: boolean
}

export async function getAllRepoRules(): Promise<RepoRule[]> {
  await getDb()
  const rows = exec("SELECT * FROM repo_rules ORDER BY is_default DESC, repo_name ASC") as unknown as RepoRule[]
  return rows
}

export async function getRepoRuleByRepo(repoName: string): Promise<RepoRule | null> {
  await getDb()
  const rows = exec("SELECT * FROM repo_rules WHERE repo_name = ? LIMIT 1", [repoName]) as unknown as RepoRule[]
  return rows[0] ?? null
}

export async function getDefaultRepoRule(): Promise<RepoRule | null> {
  await getDb()
  const rows = exec("SELECT * FROM repo_rules WHERE is_default = 1 LIMIT 1") as unknown as RepoRule[]
  return rows[0] ?? null
}

export async function createRepoRule(input: CreateRepoRuleInput): Promise<RepoRule> {
  await getDb()
  exec(
    `INSERT INTO repo_rules (repo_name, label, rules, is_default, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))`,
    [input.repo_name, input.label, input.rules, input.is_default ? 1 : 0]
  )
  await persist()
  const rows = exec("SELECT * FROM repo_rules WHERE repo_name = ? ORDER BY id DESC LIMIT 1", [input.repo_name]) as unknown as RepoRule[]
  return rows[0]
}

export async function updateRepoRule(input: UpdateRepoRuleInput): Promise<RepoRule> {
  await getDb()
  const sets: string[] = []
  const vals: (string | number)[] = []

  if (input.repo_name !== undefined) {
    sets.push("repo_name = ?")
    vals.push(input.repo_name)
  }
  if (input.label !== undefined) {
    sets.push("label = ?")
    vals.push(input.label)
  }
  if (input.rules !== undefined) {
    sets.push("rules = ?")
    vals.push(input.rules)
  }
  if (input.is_default !== undefined) {
    sets.push("is_default = ?")
    vals.push(input.is_default ? 1 : 0)
  }
  sets.push("updated_at = datetime('now')")
  vals.push(input.id)

  exec(`UPDATE repo_rules SET ${sets.join(", ")} WHERE id = ?`, vals)
  await persist()
  const rows = exec("SELECT * FROM repo_rules WHERE id = ? LIMIT 1", [input.id]) as unknown as RepoRule[]
  return rows[0]
}

export async function deleteRepoRule(id: number): Promise<void> {
  await getDb()
  exec("DELETE FROM repo_rules WHERE id = ?", [id])
  await persist()
}

export async function upsertRepoRule(repoName: string, label: string, rules: string): Promise<RepoRule> {
  const existing = await getRepoRuleByRepo(repoName)
  if (existing) {
    return updateRepoRule({ id: existing.id, label, rules })
  }
  return createRepoRule({ repo_name: repoName, label, rules })
}
