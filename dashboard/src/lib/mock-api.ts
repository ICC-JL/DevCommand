import * as data from "./mock-data"

export * from "./mock-data"

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function randomDelay(min = 300, max = 900) {
  return delay(min + Math.random() * (max - min))
}

export async function fetchCases() {
  await randomDelay()
  return [...data.cases]
}

export async function fetchPullRequests() {
  await randomDelay()
  return [...data.pullRequests]
}

export async function fetchClients() {
  await randomDelay()
  return [...data.clientsMatrix]
}

export async function fetchEmails(folder: data.EmailFolder = "Inbox") {
  await randomDelay()
  return data.emails.filter((e) => e.folder === folder)
}

export async function fetchActivities() {
  await randomDelay(200, 500)
  return [...data.activities]
}

export async function fetchNotifications() {
  await randomDelay(200, 400)
  return [...data.notifications]
}

export async function fetchConnectionStatuses() {
  await randomDelay(200, 400)
  return [...data.connectionStatuses]
}

export async function fetchAIProviders() {
  await randomDelay(200, 500)
  return [...data.aiProviders]
}

export async function fetchPrompts() {
  await randomDelay(200, 400)
  return [...data.prompts]
}

export async function fetchReviewHistory() {
  await randomDelay(300, 600)
  return [...data.reviewHistory]
}

export async function fetchSettings() {
  await randomDelay(200, 400)
  return { ...data.initialSettings }
}

export async function testConnection(type: string) {
  await randomDelay(600, 1500)
  const failing = ["outlook"]
  if (failing.includes(type)) {
    return { ok: false, message: "Connection timed out. Please check credentials." }
  }
  if (type === "opencode") {
    return { ok: true, message: "Connected (slow response)." }
  }
  return { ok: true, message: "Connected successfully." }
}

export function searchAll(query: string) {
  const q = query.toLowerCase()
  const results = [
    ...data.cases
      .filter((c) => c.title.toLowerCase().includes(q) || c.client.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      .map((c) => ({ type: "case" as const, id: c.id, title: c.title, subtitle: c.client })),
    ...data.pullRequests
      .filter((p) => p.title.toLowerCase().includes(q) || p.repo.toLowerCase().includes(q) || p.author.toLowerCase().includes(q))
      .map((p) => ({ type: "pr" as const, id: p.id, title: p.title, subtitle: p.repo })),
    ...data.clientsMatrix
      .filter((c) => c.name.toLowerCase().includes(q))
      .map((c) => ({ type: "client" as const, id: c.id, title: c.name, subtitle: `PHILTAX ${c.currentPhiltax}` })),
    ...data.emails
      .filter((e) => e.subject.toLowerCase().includes(q) || e.sender.toLowerCase().includes(q))
      .map((e) => ({ type: "email" as const, id: e.id, title: e.subject, subtitle: e.sender }))
  ]
  return results
}
