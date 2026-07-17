import initSqlJs, { type Database } from "sql.js"
import { SEED_ACUMATICA_REVIEWER } from "./seed-data"

const DB_KEY = "devcommand_sqlite_db"
const DB_VERSION = 1

let db: Database | null = null
let initPromise: Promise<Database> | null = null

async function loadDbFromIndexedDB(): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    const request = indexedDB.open("DevCommandDB", DB_VERSION)
    request.onupgradeneeded = () => {
      const idb = request.result
      if (!idb.objectStoreNames.contains("files")) {
        idb.createObjectStore("files")
      }
    }
    request.onsuccess = () => {
      const idb = request.result
      const tx = idb.transaction("files", "readonly")
      const store = tx.objectStore("files")
      const getReq = store.get(DB_KEY)
      getReq.onsuccess = () => {
        const result = getReq.result ?? null
        if (result) {
          console.log(`[SQLite] Loaded ${result.length} bytes from IndexedDB`)
        } else {
          console.log("[SQLite] No saved DB found in IndexedDB")
        }
        resolve(result)
      }
      getReq.onerror = () => resolve(null)
    }
    request.onerror = () => resolve(null)
  })
}

async function saveDbToIndexedDB(data: Uint8Array): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("DevCommandDB", DB_VERSION)
    request.onupgradeneeded = () => {
      const idb = request.result
      if (!idb.objectStoreNames.contains("files")) {
        idb.createObjectStore("files")
      }
    }
    request.onsuccess = () => {
      const idb = request.result
      const tx = idb.transaction("files", "readwrite")
      const store = tx.objectStore("files")
      const putReq = store.put(data, DB_KEY)

      // Wait for the TRANSACTION to complete, not just the put request
      tx.oncomplete = () => {
        console.log(`[SQLite] Persisted ${data.length} bytes to IndexedDB`)
        resolve()
      }
      tx.onerror = () => reject(new Error("IndexedDB transaction failed"))
      tx.onabort = () => reject(new Error("IndexedDB transaction aborted"))
      putReq.onerror = () => reject(new Error("Failed to put data into IndexedDB"))
    }
    request.onerror = () => reject(new Error("Failed to open IndexedDB"))
  })
}

async function createSchema(database: Database) {
  database.run(`
    CREATE TABLE IF NOT EXISTS repo_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      repo_name TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      rules TEXT NOT NULL,
      is_default INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `)

  database.run(`
    CREATE TABLE IF NOT EXISTS review_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pr_number INTEGER,
      repo_name TEXT,
      provider TEXT,
      prompt_label TEXT,
      result_summary TEXT,
      tokens_used INTEGER,
      full_result TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `)

  // Migrate review_history: add missing columns if old schema
  migrateReviewHistory(database)

  // Clean up corrupt rows inserted when statement bindings were dropped
  // (old exec() ran the INSERT a second time with cleared bindings, producing all-NULL rows)
  database.run("DELETE FROM review_history WHERE pr_number IS NULL")

  // Seed default global fallback if absent
  const stmt = database.prepare("SELECT COUNT(*) as cnt FROM repo_rules WHERE is_default = 1")
  stmt.step()
  const hasDefault = stmt.getAsObject().cnt as number
  stmt.free()

  if (!hasDefault) {
    database.run(
      `INSERT INTO repo_rules (repo_name, label, rules, is_default) VALUES (?, ?, ?, ?)`,
      ["*", "Global Default", "", 1]
    )
  }

  // Seed Acumatica reviewer for ISV-CASHFUND-MANAGEMENT if absent
  const seedStmt = database.prepare("SELECT COUNT(*) as cnt FROM repo_rules WHERE repo_name = ?")
  seedStmt.bind(["ISV-CASHFUND-MANAGEMENT"])
  seedStmt.step()
  const hasSeed = seedStmt.getAsObject().cnt as number
  seedStmt.free()

  if (!hasSeed) {
    database.run(
      `INSERT OR IGNORE INTO repo_rules (repo_name, label, rules, is_default) VALUES (?, ?, ?, ?)`,
      ["ISV-CASHFUND-MANAGEMENT", "Acumatica CFM Reviewer", SEED_ACUMATICA_REVIEWER, 0]
    )
  }
}

function migrateReviewHistory(database: Database) {
  const cols = database.exec("PRAGMA table_info(review_history)")
  const existing = new Set<string>()
  if (cols.length > 0 && cols[0].values) {
    for (const row of cols[0].values) {
      existing.add(String(row[1]))
    }
  }
  const needed = ["pr_title", "critical", "major", "minor"]
  for (const col of needed) {
    if (!existing.has(col)) {
      database.run(`ALTER TABLE review_history ADD COLUMN ${col} TEXT`)
    }
  }
}

async function initDatabase(): Promise<Database> {
  if (db) return db
  if (initPromise) return initPromise

  initPromise = (async () => {
    try {
      const SQL = await initSqlJs({ locateFile: () => `/sql-wasm.wasm` })

      const saved = await loadDbFromIndexedDB()
      if (saved) {
        db = new SQL.Database(saved)
      } else {
        db = new SQL.Database()
      }

      await createSchema(db)
      await persist()

      return db
    } catch (err) {
      db = null
      initPromise = null
      throw err
    }
  })()

  return initPromise
}

export async function persist(): Promise<void> {
  if (!db) return
  const data = db.export()
  await saveDbToIndexedDB(data)
}

export async function getDb(): Promise<Database> {
  return initDatabase()
}

export function exec(sql: string, params?: (string | number | null)[]) {
  if (!db) throw new Error("DB not initialized")
  if (params && params.length > 0) {
    const stmt = db.prepare(sql)
    stmt.bind(params)
    const rows: Record<string, unknown>[] = []
    while (stmt.step()) {
      rows.push(stmt.getAsObject())
    }
    stmt.free()
    return rows
  }
  const res = db.exec(sql)
  const rows: Record<string, unknown>[] = []
  if (res.length > 0 && res[0].values) {
    const cols = res[0].columns
    for (const val of res[0].values) {
      const row: Record<string, unknown> = {}
      cols.forEach((col: string, idx: number) => (row[col] = val[idx]))
      rows.push(row)
    }
  }
  return rows
}

export async function resetDb(): Promise<void> {
  const SQL = await initSqlJs({ locateFile: () => `/sql-wasm.wasm` })
  db = new SQL.Database()
  await createSchema(db)
  await persist()
}
