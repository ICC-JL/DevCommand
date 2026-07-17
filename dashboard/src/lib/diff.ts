export interface DiffLine {
  type: "hunk" | "add" | "del" | "context"
  oldLine: number | null
  newLine: number | null
  content: string
}

export function parsePatch(patch: string): DiffLine[] {
  const lines = patch.split("\n")
  const result: DiffLine[] = []
  let oldLine = 0
  let newLine = 0

  for (const raw of lines) {
    if (raw.startsWith("@@")) {
      const match = raw.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/)
      if (match) {
        oldLine = parseInt(match[1], 10)
        newLine = parseInt(match[2], 10)
      }
      result.push({ type: "hunk", oldLine: null, newLine: null, content: raw })
    } else if (raw.startsWith("+")) {
      result.push({ type: "add", oldLine: null, newLine, content: raw.slice(1) })
      newLine++
    } else if (raw.startsWith("-")) {
      result.push({ type: "del", oldLine, newLine: null, content: raw.slice(1) })
      oldLine++
    } else if (raw.startsWith(" ")) {
      result.push({ type: "context", oldLine, newLine, content: raw.slice(1) })
      oldLine++
      newLine++
    } else if (raw.startsWith("\\")) {
      // "\ No newline at end of file" — ignore
    } else {
      result.push({ type: "context", oldLine, newLine, content: raw })
      oldLine++
      newLine++
    }
  }
  return result
}
