import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { errorMessage } from "@/lib/utils"
import {
  getAllRepoRules,
  createRepoRule,
  updateRepoRule,
  deleteRepoRule,
  type RepoRule,
} from "@/lib/repo-rules-api"
import { Pencil, Trash2, Plus, Save, X } from "lucide-react"

export function RepoRulesSettings() {
  const [rules, setRules] = useState<RepoRule[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<RepoRule | null>(null)
  const [isAdding, setIsAdding] = useState(false)

  const [formRepo, setFormRepo] = useState("")
  const [formLabel, setFormLabel] = useState("")
  const [formRules, setFormRules] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAllRepoRules()
      setRules(data)
    } catch (err: unknown) {
      toast.error("Failed to load repo rules: " + errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const resetForm = () => {
    setFormRepo("")
    setFormLabel("")
    setFormRules("")
    setEditing(null)
    setIsAdding(false)
  }

  const handleEdit = (rule: RepoRule) => {
    setEditing(rule)
    setFormRepo(rule.repo_name)
    setFormLabel(rule.label)
    setFormRules(rule.rules)
    setIsAdding(true)
  }

  const handleSave = async () => {
    if (!formRepo.trim() || !formLabel.trim()) {
      toast.error("Repo name and label are required")
      return
    }
    try {
      if (editing) {
        await updateRepoRule({
          id: editing.id,
          repo_name: formRepo,
          label: formLabel,
          rules: formRules,
        })
        toast.success("Rule updated")
      } else {
        await createRepoRule({
          repo_name: formRepo,
          label: formLabel,
          rules: formRules,
        })
        toast.success("Rule created")
      }
      resetForm()
      load()
    } catch (err: unknown) {
      toast.error("Save failed: " + errorMessage(err))
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this rule?")) return
    try {
      await deleteRepoRule(id)
      toast.success("Rule deleted")
      load()
    } catch (err: unknown) {
      toast.error("Delete failed: " + errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="font-heading text-lg">Repository Rule Templates</CardTitle>
              <CardDescription>
                Manage per-repo review prompts. The AI Review module auto-loads the rule matching the selected PR&apos;s repository.
              </CardDescription>
            </div>
            {!isAdding && (
              <Button size="sm" className="gap-2" onClick={() => setIsAdding(true)}>
                <Plus className="size-4" /> Add Rule
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {isAdding && (
            <div className="flex flex-col gap-4 rounded-lg border border-border/60 bg-muted/20 p-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-sm">Repository Name</Label>
                  <Input
                    placeholder="e.g., ISV-CASHFUND-MANAGEMENT"
                    value={formRepo}
                    onChange={(e) => setFormRepo(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-sm">Label</Label>
                  <Input
                    placeholder="e.g., Acumatica CFM Reviewer"
                    value={formLabel}
                    onChange={(e) => setFormLabel(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-sm">Review Rules (Markdown)</Label>
                <Textarea
                  placeholder="Paste your reviewer prompt here..."
                  value={formRules}
                  onChange={(e) => setFormRules(e.target.value)}
                  className="min-h-[240px] max-h-[400px] resize-none overflow-y-auto font-mono text-xs leading-relaxed"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={resetForm}>
                  <X className="size-4" /> Cancel
                </Button>
                <Button size="sm" className="gap-2" onClick={handleSave}>
                  <Save className="size-4" /> {editing ? "Update" : "Save"}
                </Button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Default</TableHead>
                  <TableHead>Repository</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : rules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground">
                      No rules saved yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  rules.map((r) => (
                    <TableRow key={r.id} className="hover:bg-muted/40">
                      <TableCell>
                        {r.is_default ? (
                          <Badge variant="default">Default</Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{r.repo_name}</TableCell>
                      <TableCell className="text-sm">{r.label}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleEdit(r)}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          {!r.is_default && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleDelete(r.id)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
