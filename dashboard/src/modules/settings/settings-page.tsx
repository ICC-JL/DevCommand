import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { RefreshCw, Save, Download, Upload, Bot, Database, Mail, Settings2, GitBranch, HardDrive } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { persist as persistSqlite } from "@/lib/sqlite-db"
import { RepoRulesSettings } from "./repo-rules-settings"
import { useAmbientCharacter } from "@/hooks/use-ambient-character"
import { useFontPreference } from "@/hooks/use-font-preference"
import { cn } from "@/lib/utils"
import { getSettings, saveSettings, testConnection, type SettingsDto } from "@/lib/api-client"

export function SettingsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settings, setSettings] = useState<SettingsDto | null>(null)
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string } | null>>({})
  const [testing, setTesting] = useState<Record<string, boolean>>({})
  const [character, setCharacter] = useAmbientCharacter()
  const [font, setFont] = useFontPreference()

  useEffect(() => {
    getSettings()
      .then((s) => setSettings(s))
      .catch((err) => toast.error("Failed to load settings: " + err.message))
      .finally(() => setLoading(false))
  }, [])

  const update = useCallback((patch: Partial<SettingsDto>) => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])

  const handleTest = async (key: string) => {
    setTesting((t) => ({ ...t, [key]: true }))
    setTestResults((r) => ({ ...r, [key]: null }))
    try {
      const res = await testConnection(key)
      setTestResults((r) => ({ ...r, [key]: res }))
      toast[res.ok ? "success" : "error"](res.message)
    } catch (err: any) {
      const msg = err.message || "Test failed"
      setTestResults((r) => ({ ...r, [key]: { ok: false, message: msg } }))
      toast.error(msg)
    } finally {
      setTesting((t) => ({ ...t, [key]: false }))
    }
  }

  const handleSave = async () => {
    if (!settings) return
    setSaving(true)
    try {
      const saved = await saveSettings(settings)
      setSettings(saved)
      toast.success("Settings saved to server")
    } catch (err: any) {
      toast.error("Save failed: " + (err.message || "Unknown error"))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Tabs defaultValue="integrations" className="flex flex-col gap-4">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="integrations" className="gap-2">
            <Database className="size-4" /> Integrations
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-2">
            <Bot className="size-4" /> AI Review
          </TabsTrigger>
          <TabsTrigger value="preferences" className="gap-2">
            <Settings2 className="size-4" /> Preferences
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Mail className="size-4" /> Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="integrations" className="mt-0">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ConfigCard
              icon={Database}
              title="Cases API"
              description="Endpoint and credentials for the internal cases API."
              fields={[
                { label: "Endpoint URL", value: settings?.casesApiUrl || "", type: "text", onChange: (v) => update({ casesApiUrl: v }) },
                { label: "API Key", value: settings?.casesApiKey || "", type: "password", onChange: (v) => update({ casesApiKey: v }) },
              ]}
              testKey="cases"
              onTest={handleTest}
              testResult={testResults["cases"]}
              testing={testing["cases"]}
            />
            <ConfigCard
              icon={Database}
              title="Client Matrix API"
              description="Endpoint for the client version matrix."
              fields={[
                { label: "Endpoint URL", value: settings?.matrixApiUrl || "", type: "text", onChange: (v) => update({ matrixApiUrl: v }) },
              ]}
              testKey="cases"
              onTest={handleTest}
              testResult={testResults["cases"]}
              testing={testing["cases"]}
            />
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="size-5 text-muted-foreground" />
                  <CardTitle className="font-heading text-base">GitHub</CardTitle>
                </div>
                <CardDescription>Personal Access Token and account type for PR monitoring.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-sm">Account Type</Label>
                  <Select
                    value={settings?.githubAccountType || "personal"}
                    onValueChange={(v) => update({ githubAccountType: v || "personal" })}
                  >
                    <SelectTrigger className="w-full lg:w-56">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="personal">Personal Account</SelectItem>
                      <SelectItem value="organization">Organization</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {settings?.githubAccountType === "organization" && (
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm">Organization Name</Label>
                    <Input
                      type="text"
                      value={settings?.githubOrg || ""}
                      onChange={(e) => update({ githubOrg: e.target.value })}
                      placeholder="e.g., acme-corp"
                    />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <Label className="text-sm">Personal Access Token</Label>
                  <SecretInput
                    value={settings?.githubPat || ""}
                    onChange={(v) => update({ githubPat: v })}
                    placeholder="ghp_..."
                  />
                  <p className="text-xs text-muted-foreground">Requires repo and read:org scopes. Stored encrypted server-side.</p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Last updated: {settings?.updatedAt ? new Date(settings.updatedAt).toLocaleString() : "Never"}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    disabled={testing["github"]}
                    onClick={() => handleTest("github")}
                  >
                    <RefreshCw className={cn("size-4", testing["github"] && "animate-spin")} />
                    Test
                  </Button>
                </div>
                {testResults["github"] && (
                  <p className={cn("text-xs", testResults["github"].ok ? "text-emerald" : "text-rose")}>{testResults["github"].message}</p>
                )}
              </CardContent>
            </Card>
            <ConfigCard
              icon={Mail}
              title="Outlook / Microsoft Graph"
              description="Read-only mail access configuration."
              fields={[
                { label: "Tenant ID", value: settings?.outlookTenant || "", type: "text", onChange: (v) => update({ outlookTenant: v }) },
                { label: "Client ID", value: settings?.outlookClientId || "", type: "text", onChange: (v) => update({ outlookClientId: v }) },
              ]}
              testKey="outlook"
              onTest={handleTest}
              testResult={testResults["outlook"]}
              testing={testing["outlook"]}
            />
          </div>
        </TabsContent>

        <TabsContent value="ai" className="mt-0 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <AIProviderCard
              name="Kimi"
              endpoint={settings?.kimiEndpoint || "https://api.kimi.com/coding/v1"}
              apiKey={settings?.kimiApiKey || ""}
              model={settings?.kimiModel || "kimi-for-coding"}
              active={true}
              modelOptions={[
                "kimi-for-coding",
                "kimi-for-coding-highspeed",
              ]}
              onEndpointChange={(v) => update({ kimiEndpoint: v })}
              onKeyChange={(v) => update({ kimiApiKey: v })}
              onModelChange={(v) => update({ kimiModel: v })}
              testKey="kimi"
              onTest={handleTest}
              testResult={testResults["kimi"]}
              testing={testing["kimi"]}
            />
            <AIProviderCard
              name="OpenCode Go"
              endpoint={settings?.opencodeEndpoint || "https://api.opencode.ai/v1"}
              apiKey={settings?.opencodeApiKey || ""}
              active={false}
              onEndpointChange={(v) => update({ opencodeEndpoint: v })}
              onKeyChange={(v) => update({ opencodeApiKey: v })}
              testKey="opencode"
              onTest={handleTest}
              testResult={testResults["opencode"]}
              testing={testing["opencode"]}
            />
            <AIProviderCard
              name="OpenRouter"
              endpoint={settings?.openrouterEndpoint || "https://openrouter.ai/api/v1"}
              apiKey={settings?.openrouterApiKey || ""}
              model={settings?.openrouterModel || "anthropic/claude-3.5-sonnet"}
              active={true}
              onEndpointChange={(v) => update({ openrouterEndpoint: v })}
              onKeyChange={(v) => update({ openrouterApiKey: v })}
              onModelChange={(v) => update({ openrouterModel: v })}
              testKey="openrouter"
              onTest={handleTest}
              testResult={testResults["openrouter"]}
              testing={testing["openrouter"]}
            />
          </div>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="font-heading text-base">Local Data Persistence</CardTitle>
                  <CardDescription className="text-xs">Force-save review history and repo rules to browser storage</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={async () => {
                    try {
                      await persistSqlite()
                      toast.success("Local data persisted to IndexedDB")
                    } catch (err: any) {
                      toast.error("Persist failed: " + (err.message || "Unknown error"))
                    }
                  }}
                >
                  <HardDrive className="size-4" />
                  Persist Now
                </Button>
              </div>
            </CardHeader>
          </Card>

          <RepoRulesSettings />
        </TabsContent>

        <TabsContent value="preferences" className="mt-0 flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Refresh Intervals</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <IntervalSlider label="Cases" value={settings?.refreshCases ?? 5} onChange={(v) => update({ refreshCases: v })} />
              <IntervalSlider label="Pull Requests" value={settings?.refreshPrs ?? 2} onChange={(v) => update({ refreshPrs: v })} />
              <IntervalSlider label="Emails" value={settings?.refreshEmails ?? 3} onChange={(v) => update({ refreshEmails: v })} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Application</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Default Landing Page</Label>
                <select
                  value={settings?.defaultLanding || "home"}
                  onChange={(e) => update({ defaultLanding: e.target.value })}
                  className="h-9 rounded-md border border-border bg-card px-3 text-sm"
                >
                  <option value="home">Dashboard Hub</option>
                  <option value="cases">Cases</option>
                  <option value="prs">Pull Requests</option>
                  <option value="matrix">Client Matrix</option>
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Ambient Character</Label>
                <select
                  value={character}
                  onChange={(e) => setCharacter(e.target.value as typeof character)}
                  className="h-9 rounded-md border border-border bg-card px-3 text-sm"
                >
                  <option value="soot">Soot Sprites</option>
                  <option value="noface">No-Face</option>
                  <option value="calcifer">Calcifer</option>
                  <option value="off">Off</option>
                </select>
                <p className="text-xs text-muted-foreground">Background companion that appears across every page.</p>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Font Style</Label>
                <select
                  value={font}
                  onChange={(e) => setFont(e.target.value as typeof font)}
                  className="h-9 rounded-md border border-border bg-card px-3 text-sm"
                >
                  <option value="default">Default (Inter / Space Grotesk)</option>
                  <option value="press-start">Press Start 2P</option>
                  <option value="pixelify">Pixelify Sans</option>
                  <option value="vt323">VT323</option>
                </select>
                <p className="text-xs text-muted-foreground">Applies globally to headings, body text, and UI labels.</p>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
                <div className="flex flex-col">
                  <span className="font-medium">Backup Settings</span>
                  <span className="text-xs text-muted-foreground">Export all configuration as JSON.</span>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="gap-2">
                    <Download className="size-4" /> Export
                  </Button>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Upload className="size-4" /> Import
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="mt-0">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Notification Preferences</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <NotificationToggle label="New PR alerts" checked={settings?.notificationsNewPr ?? true} onChange={(v) => update({ notificationsNewPr: v })} />
              <NotificationToggle label="New case alerts" checked={settings?.notificationsNewCase ?? true} onChange={(v) => update({ notificationsNewCase: v })} />
              <NotificationToggle label="New email alerts" checked={settings?.notificationsNewEmail ?? false} onChange={(v) => update({ notificationsNewEmail: v })} />
              <NotificationToggle label="Sync failure alerts" checked={settings?.notificationsSyncFailure ?? true} onChange={(v) => update({ notificationsSyncFailure: v })} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button className="gap-2" onClick={handleSave} disabled={saving}>
          <Save className={cn("size-4", saving && "animate-spin")} />
          Save Settings
        </Button>
      </div>
    </div>
  )
}

function ConfigCard({
  icon: Icon,
  title,
  description,
  fields,
  testKey,
  onTest,
  testResult,
  testing
}: {
  icon: typeof Database
  title: string
  description: string
  fields: { label: string; value: string; type: string; onChange: (v: string) => void }[]
  testKey: string
  onTest: (key: string) => void
  testResult: { ok: boolean; message: string } | null
  testing: boolean
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Icon className="size-5 text-muted-foreground" />
          <CardTitle className="font-heading text-base">{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {fields.map((f) => (
          <div key={f.label} className="flex flex-col gap-1.5">
            <Label className="text-sm">{f.label}</Label>
            {f.type === "password" ? (
              <SecretInput value={f.value} onChange={f.onChange} />
            ) : (
              <Input type={f.type} value={f.value} onChange={(e) => f.onChange(e.target.value)} />
            )}
          </div>
        ))}
        <div className="flex items-center justify-between pt-2">
          <div />
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={testing}
            onClick={() => onTest(testKey)}
          >
            <RefreshCw className={cn("size-4", testing && "animate-spin")} />
            Test
          </Button>
        </div>
        {testResult && (
          <p className={cn("text-xs", testResult.ok ? "text-emerald" : "text-rose")}>{testResult.message}</p>
        )}
      </CardContent>
    </Card>
  )
}

function AIProviderCard({
  name,
  apiKey,
  endpoint,
  active,
  model,
  modelOptions,
  testKey,
  onTest,
  testResult,
  testing,
  onEndpointChange,
  onKeyChange,
  onModelChange
}: {
  name: string
  apiKey: string
  endpoint: string
  active: boolean
  model?: string
  modelOptions?: string[]
  testKey: string
  onTest: (key: string) => void
  testResult: { ok: boolean; message: string } | null
  testing: boolean
  onEndpointChange: (v: string) => void
  onKeyChange: (v: string) => void
  onModelChange?: (v: string) => void
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="size-5 text-muted-foreground" />
            <CardTitle className="font-heading text-base">{name}</CardTitle>
          </div>
          <Badge variant={active ? "default" : "secondary"}>{active ? "Active" : "Inactive"}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label className="text-sm">Endpoint</Label>
          <Input value={endpoint} onChange={(e) => onEndpointChange(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-sm">API Key</Label>
          <SecretInput value={apiKey} onChange={onKeyChange} />
        </div>
        {model && onModelChange && (
          <div className="flex flex-col gap-1.5">
            <Label className="text-sm">Model</Label>
            {modelOptions && modelOptions.length > 0 ? (
              <Select value={model} onValueChange={(v) => v && onModelChange(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select model" />
                </SelectTrigger>
                <SelectContent>
                  {modelOptions.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={model} onChange={(e) => onModelChange(e.target.value)} />
            )}
          </div>
        )}
        <div className="flex items-center justify-between pt-2">
          <div />
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={testing}
            onClick={() => onTest(testKey)}
          >
            <RefreshCw className={cn("size-4", testing && "animate-spin")} />
            Test
          </Button>
        </div>
        {testResult && (
          <p className={cn("text-xs", testResult.ok ? "text-emerald" : "text-rose")}>{testResult.message}</p>
        )}
      </CardContent>
    </Card>
  )
}

function IntervalSlider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm">{label}</Label>
        <span className="text-sm font-medium">{value} min</span>
      </div>
      <Slider value={[value]} min={1} max={30} step={1} onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)} />
    </div>
  )
}

function NotificationToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
      <Label className="text-sm font-medium">{label}</Label>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function isMasked(value?: string): boolean {
  return value?.includes("•") ?? false
}

function SecretInput({
  value,
  onChange,
  placeholder
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const masked = isMasked(value)
  const [text, setText] = useState(masked ? "" : value)

  // When the server returns a masked value (after save or on first load),
  // clear the local text so the user sees an empty field.
  useEffect(() => {
    if (masked) setText("")
  }, [masked])

  return (
    <div className="flex flex-col gap-1">
      <input
        type="password"
        className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          onChange(e.target.value)
        }}
        placeholder={masked ? "•••• (saved) — type to replace" : placeholder}
      />
      {masked && (
        <span className="text-xs text-muted-foreground">Saved on server. Type to replace.</span>
      )}
    </div>
  )
}
