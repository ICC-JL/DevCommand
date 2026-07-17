import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { RefreshCw, Save, Bot, Database, Settings2, Mail, GitBranch, HardDrive } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { persist as persistSqlite } from "@/lib/sqlite-db"
import { RepoRulesSettings } from "./repo-rules-settings"
import { useAmbientCharacter } from "@/hooks/use-ambient-character"
import { usePet, type PetState } from "@/hooks/use-pet"
import { useFontPreference } from "@/hooks/use-font-preference"
import { useAuth, isLead, isDevOrLead } from "@/hooks/use-auth"
import { cn, errorMessage } from "@/lib/utils"
import { loadVoices } from "@/lib/speech"
import {
  getGlobalSettings,
  saveGlobalSettings,
  getIntegrations,
  saveIntegrations,
  getPreferences,
  savePreferences,
  testConnection,
  type GlobalSettingsDto,
  type IntegrationsDto,
  type PreferencesDto,
} from "@/lib/api-client"

export function SettingsPage() {
  const { user } = useAuth()
  const lead = isLead(user?.roles)
  const canIntegrate = isDevOrLead(user?.roles)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [global, setGlobal] = useState<GlobalSettingsDto | null>(null)
  const [integrations, setIntegrations] = useState<IntegrationsDto | null>(null)
  const [prefs, setPrefs] = useState<PreferencesDto | null>(null)
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string } | null>>({})
  const [testing, setTesting] = useState<Record<string, boolean>>({})
  const [character, setCharacter] = useAmbientCharacter()
  const [pet, setPet] = usePet()
  const [font, setFont] = useFontPreference()
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])

  useEffect(() => {
    loadVoices().then(setVoices).catch(() => setVoices([]))
  }, [])

  useEffect(() => {
    async function load() {
      try {
        const tasks: Promise<unknown>[] = []
        if (lead) tasks.push(getGlobalSettings().then(setGlobal).catch(() => {}))
        if (canIntegrate) tasks.push(getIntegrations().then(setIntegrations).catch(() => {}))
        tasks.push(getPreferences().then(setPrefs).catch(() => {}))
        await Promise.all(tasks)
      } catch (err: unknown) {
        toast.error("Failed to load settings: " + errorMessage(err))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [lead, canIntegrate])

  const updateGlobal = useCallback((patch: Partial<GlobalSettingsDto>) => {
    setGlobal((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])
  const updateIntegrations = useCallback((patch: Partial<IntegrationsDto>) => {
    setIntegrations((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])
  const updatePrefs = useCallback((patch: Partial<PreferencesDto>) => {
    setPrefs((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])

  const handleTest = async (key: string) => {
    setTesting((t) => ({ ...t, [key]: true }))
    setTestResults((r) => ({ ...r, [key]: null }))
    try {
      const res = await testConnection(key)
      setTestResults((r) => ({ ...r, [key]: res }))
      toast[res.ok ? "success" : "error"](res.message)
    } catch (err: unknown) {
      const msg = errorMessage(err, "Test failed")
      setTestResults((r) => ({ ...r, [key]: { ok: false, message: msg } }))
      toast.error(msg)
    } finally {
      setTesting((t) => ({ ...t, [key]: false }))
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (lead && global) {
        const saved = await saveGlobalSettings(global)
        setGlobal(saved)
      }
      if (canIntegrate && integrations) {
        const saved = await saveIntegrations(integrations)
        setIntegrations(saved)
      }
      if (prefs) {
        const saved = await savePreferences(prefs)
        setPrefs(saved)
      }
      toast.success("Settings saved")
    } catch (err: unknown) {
      toast.error("Save failed: " + errorMessage(err))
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

  const tabs: { value: string; label: string; icon: typeof Database }[] = []
  if (lead) {
    tabs.push({ value: "integrations", label: "Integrations", icon: Database })
    tabs.push({ value: "ai", label: "AI Review", icon: Bot })
  }
  if (canIntegrate) {
    tabs.push({ value: "github", label: "My GitHub", icon: GitBranch })
  }
  tabs.push({ value: "preferences", label: "Preferences", icon: Settings2 })
  tabs.push({ value: "notifications", label: "Notifications", icon: Mail })

  return (
    <div className="flex flex-col gap-6">
      <Tabs defaultValue={lead ? "integrations" : canIntegrate ? "github" : "preferences"} className="flex flex-col gap-4">
        <TabsList className="w-full justify-start">
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="gap-2">
              <t.icon className="size-4" /> {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {lead && (
          <TabsContent value="integrations" className="mt-0">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ConfigCard
                icon={Database}
                title="Cases API"
                description="Shared endpoint for the internal cases API."
                fields={[
                  { label: "Endpoint URL", value: global?.casesApiUrl || "", type: "text", onChange: (v) => updateGlobal({ casesApiUrl: v }) },
                ]}
              />
              <ConfigCard
                icon={Database}
                title="Client Matrix API"
                description="Endpoint for the client version matrix."
                fields={[
                  { label: "Endpoint URL", value: global?.matrixApiUrl || "", type: "text", onChange: (v) => updateGlobal({ matrixApiUrl: v }) },
                ]}
              />
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <GitBranch className="size-5 text-muted-foreground" />
                    <CardTitle className="font-heading text-base">Viewer GitHub (Shared Read-Only)</CardTitle>
                  </div>
                  <CardDescription>Shared PAT used for Viewers to browse repos and merged PRs.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <Label className="text-sm">Account Type</Label>
                    <Select
                      value={global?.viewerGitHubAccountType || "personal"}
                      onValueChange={(v) => updateGlobal({ viewerGitHubAccountType: v || "personal" })}
                    >
                      <SelectTrigger className="w-full lg:w-56"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="personal">Personal Account</SelectItem>
                        <SelectItem value="organization">Organization</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {global?.viewerGitHubAccountType === "organization" && (
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-sm">Organization Name</Label>
                      <Input value={global?.viewerGitHubOrg || ""} onChange={(e) => updateGlobal({ viewerGitHubOrg: e.target.value })} placeholder="e.g., acme-corp" />
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm">Shared Personal Access Token</Label>
                    <SecretInput value={global?.viewerGitHubPat || ""} onChange={(v) => updateGlobal({ viewerGitHubPat: v })} placeholder="ghp_..." />
                    <p className="text-xs text-muted-foreground">Requires read-only repo scope. Stored encrypted in SQL Server.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

        {lead && (
          <TabsContent value="ai" className="mt-0 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <AIProviderCard
                name="Kimi"
                endpoint={global?.kimiEndpoint || "https://api.kimi.com/coding/v1"}
                apiKey={global?.kimiApiKey || ""}
                model={global?.kimiModel || "kimi-for-coding"}
                active={global?.activeAiProvider === "kimi"}
                modelOptions={["kimi-for-coding", "kimi-for-coding-highspeed"]}
                onEndpointChange={(v) => updateGlobal({ kimiEndpoint: v })}
                onKeyChange={(v) => updateGlobal({ kimiApiKey: v })}
                onModelChange={(v) => updateGlobal({ kimiModel: v })}
                testKey="kimi"
                onTest={handleTest}
                testResult={testResults["kimi"]}
                testing={testing["kimi"]}
              />
              <AIProviderCard
                name="OpenCode Go"
                endpoint={global?.opencodeEndpoint || "https://api.opencode.ai/v1"}
                apiKey={global?.opencodeApiKey || ""}
                active={global?.activeAiProvider === "opencode"}
                onEndpointChange={(v) => updateGlobal({ opencodeEndpoint: v })}
                onKeyChange={(v) => updateGlobal({ opencodeApiKey: v })}
                testKey="opencode"
                onTest={handleTest}
                testResult={testResults["opencode"]}
                testing={testing["opencode"]}
              />
              <AIProviderCard
                name="OpenRouter"
                endpoint={global?.openrouterEndpoint || "https://openrouter.ai/api/v1"}
                apiKey={global?.openrouterApiKey || ""}
                model={global?.openrouterModel || "meta-llama/llama-3.1-8b-instruct:free"}
                active={global?.activeAiProvider === "openrouter"}
                onEndpointChange={(v) => updateGlobal({ openrouterEndpoint: v })}
                onKeyChange={(v) => updateGlobal({ openrouterApiKey: v })}
                onModelChange={(v) => updateGlobal({ openrouterModel: v })}
                testKey="openrouter"
                onTest={handleTest}
                testResult={testResults["openrouter"]}
                testing={testing["openrouter"]}
              />
            </div>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base">System Prompt</CardTitle>
                <CardDescription>Configurable code-review context. Leave blank to use the default Acumatica/C# prompt.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={global?.aiSystemPrompt || ""}
                  onChange={(e) => updateGlobal({ aiSystemPrompt: e.target.value })}
                  rows={8}
                  placeholder="You are a senior code reviewer..."
                  className="resize-y"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base">Pet System Prompt</CardTitle>
                <CardDescription>Personality for LANS, the dashboard companion on the Pet Companion page.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={global?.petSystemPrompt || ""}
                  onChange={(e) => updateGlobal({ petSystemPrompt: e.target.value })}
                  rows={8}
                  placeholder="You are LANS, a cheerful fox spirit who lives inside the DevCommand dashboard..."
                  className="resize-y"
                />
              </CardContent>
            </Card>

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
                      } catch (err: unknown) {
                        toast.error("Persist failed: " + errorMessage(err))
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
        )}

        {canIntegrate && (
          <TabsContent value="github" className="mt-0">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="size-5 text-muted-foreground" />
                  <CardTitle className="font-heading text-base">My GitHub Integration</CardTitle>
                </div>
                <CardDescription>Your personal GitHub PAT for PR modules. Stored encrypted in SQL Server.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-sm">Account Type</Label>
                  <Select
                    value={integrations?.githubAccountType || "personal"}
                    onValueChange={(v) => updateIntegrations({ githubAccountType: v || "personal" })}
                  >
                    <SelectTrigger className="w-full lg:w-56"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="personal">Personal Account</SelectItem>
                      <SelectItem value="organization">Organization</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {integrations?.githubAccountType === "organization" && (
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-sm">Organization Name</Label>
                    <Input value={integrations?.githubOrg || ""} onChange={(e) => updateIntegrations({ githubOrg: e.target.value })} placeholder="e.g., acme-corp" />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <Label className="text-sm">Personal Access Token</Label>
                  <SecretInput value={integrations?.githubPat || ""} onChange={(v) => updateIntegrations({ githubPat: v })} placeholder="ghp_..." />
                  <p className="text-xs text-muted-foreground">Requires repo and read:org scopes.</p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-muted-foreground">Last updated: {integrations?.updatedAt ? new Date(integrations.updatedAt).toLocaleString() : "Never"}</span>
                  <Button variant="outline" size="sm" className="gap-2" disabled={testing["github"]} onClick={() => handleTest("github")}>
                    <RefreshCw className={cn("size-4", testing["github"] && "animate-spin")} /> Test
                  </Button>
                </div>
                {testResults["github"] && (
                  <p className={cn("text-xs", testResults["github"].ok ? "text-emerald" : "text-rose")}>{testResults["github"].message}</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="preferences" className="mt-0 flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Refresh Intervals</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <IntervalSlider label="Cases" value={prefs?.refreshCases ?? 5} onChange={(v) => updatePrefs({ refreshCases: v })} />
              <IntervalSlider label="Pull Requests" value={prefs?.refreshPrs ?? 2} onChange={(v) => updatePrefs({ refreshPrs: v })} />
              <IntervalSlider label="Emails" value={prefs?.refreshEmails ?? 3} onChange={(v) => updatePrefs({ refreshEmails: v })} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-lg">Application</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Default Landing Page</Label>
                <select value={prefs?.defaultLanding || "home"} onChange={(e) => updatePrefs({ defaultLanding: e.target.value })} className="h-9 rounded-md border border-border bg-card px-3 text-sm">
                  <option value="home">Dashboard Hub</option>
                  <option value="cases">Cases</option>
                  <option value="prs">Pull Requests</option>
                  <option value="matrix">Client Matrix</option>
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Ambient Character</Label>
                <select value={character} onChange={(e) => setCharacter(e.target.value as typeof character)} className="h-9 rounded-md border border-border bg-card px-3 text-sm">
                  <option value="soot">Soot Sprites</option>
                  <option value="noface">No-Face</option>
                  <option value="calcifer">Calcifer</option>
                  <option value="off">Off</option>
                </select>
                <p className="text-xs text-muted-foreground">Background companion that appears across every page.</p>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="pet-toggle">Dashboard Pet</Label>
                  <p className="text-xs text-muted-foreground">
                    Interactive Live2D companion. Drag to move, click to pet.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPet({ x: null, y: null })}
                    disabled={!pet.enabled}
                  >
                    Reset position
                  </Button>
                  <Switch id="pet-toggle" checked={pet.enabled} onCheckedChange={(v) => setPet({ enabled: v })} />
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="pet-notify">Pet speaks for notifications</Label>
                  <p className="text-xs text-muted-foreground">
                    The pet surfaces new alerts with a speech bubble and lip-syncs the message.
                  </p>
                </div>
                <Switch
                  id="pet-notify"
                  checked={!pet.mute}
                  onCheckedChange={(v) => setPet({ mute: !v })}
                  disabled={!pet.enabled}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="pet-wander">Pet wanders when idle</Label>
                  <p className="text-xs text-muted-foreground">
                    The pet roams around the screen after a few seconds of inactivity.
                  </p>
                </div>
                <Switch
                  id="pet-wander"
                  checked={pet.wander}
                  onCheckedChange={(v) => setPet({ wander: v })}
                  disabled={!pet.enabled}
                />
              </div>
              {pet.enabled && pet.wander && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Wander speed</Label>
                    <span className="text-xs text-muted-foreground">{pet.wanderSpeed.toFixed(1)}x</span>
                  </div>
                  <Slider
                    value={[pet.wanderSpeed]}
                    min={0.3}
                    max={3}
                    step={0.1}
                    onValueChange={(v) => setPet({ wanderSpeed: Array.isArray(v) ? v[0] : v })}
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="pet-voice">Pet voice</Label>
                  <p className="text-xs text-muted-foreground">
                    The pet reads notification messages aloud using a cute anime-style voice.
                  </p>
                </div>
                <Switch
                  id="pet-voice"
                  checked={pet.voiceEnabled}
                  onCheckedChange={(v) => setPet({ voiceEnabled: v })}
                  disabled={!pet.enabled || pet.mute}
                />
              </div>
              {pet.enabled && !pet.mute && pet.voiceEnabled && (
                <div className="flex flex-col gap-4 rounded-lg bg-muted/30 p-3">
                  <div className="flex flex-col gap-2">
                    <Label className="text-xs">Voice preset</Label>
                    <select
                      value={pet.voicePreset}
                      onChange={(e) => {
                        const preset = e.target.value as PetState["voicePreset"]
                        const patch: Partial<PetState> = { voicePreset: preset }
                        if (preset === "anime") {
                          patch.voiceRate = 1.2
                          patch.voicePitch = 1.5
                        } else if (preset === "default") {
                          patch.voiceRate = 1
                          patch.voicePitch = 1
                        }
                        setPet(patch)
                      }}
                      className="h-9 rounded-md border border-border bg-card px-3 text-sm"
                    >
                      <option value="anime">Cute anime</option>
                      <option value="default">Default</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  {pet.voicePreset === "custom" && (
                    <div className="flex flex-col gap-2">
                      <Label className="text-xs">Voice</Label>
                      <select
                        value={pet.voiceUri ?? ""}
                        onChange={(e) => setPet({ voiceUri: e.target.value || null })}
                        className="h-9 rounded-md border border-border bg-card px-3 text-sm"
                      >
                        <option value="">Auto (anime pick)</option>
                        {voices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Speech rate</Label>
                      <span className="text-xs text-muted-foreground">{pet.voiceRate.toFixed(1)}x</span>
                    </div>
                    <Slider
                      value={[pet.voiceRate]}
                      min={0.5}
                      max={2}
                      step={0.1}
                      onValueChange={(v) => setPet({ voiceRate: Array.isArray(v) ? v[0] : v })}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Speech pitch</Label>
                      <span className="text-xs text-muted-foreground">{pet.voicePitch.toFixed(1)}</span>
                    </div>
                    <Slider
                      value={[pet.voicePitch]}
                      min={0.5}
                      max={2}
                      step={0.1}
                      onValueChange={(v) => setPet({ voicePitch: Array.isArray(v) ? v[0] : v })}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Volume</Label>
                      <span className="text-xs text-muted-foreground">{Math.round(pet.voiceVolume * 100)}%</span>
                    </div>
                    <Slider
                      value={[pet.voiceVolume]}
                      min={0}
                      max={1}
                      step={0.05}
                      onValueChange={(v) => setPet({ voiceVolume: Array.isArray(v) ? v[0] : v })}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      import("@/lib/speech").then(({ speak }) => {
                        speak("Hello! I am your dashboard companion. I will let you know when something important happens.", {
                          voiceUri: pet.voiceUri,
                          rate: pet.voiceRate,
                          pitch: pet.voicePitch,
                          volume: pet.voiceVolume,
                        })
                      })
                    }}
                  >
                    Test voice
                  </Button>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <Label>Font Style</Label>
                <select value={font} onChange={(e) => setFont(e.target.value as typeof font)} className="h-9 rounded-md border border-border bg-card px-3 text-sm">
                  <option value="default">Default (Inter / Space Grotesk)</option>
                  <option value="press-start">Press Start 2P</option>
                  <option value="pixelify">Pixelify Sans</option>
                  <option value="vt323">VT323</option>
                </select>
                <p className="text-xs text-muted-foreground">Applies globally to headings, body text, and UI labels.</p>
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
              <NotificationToggle label="New PR alerts" checked={prefs?.notificationsNewPr ?? true} onChange={(v) => updatePrefs({ notificationsNewPr: v })} />
              <NotificationToggle label="New case alerts" checked={prefs?.notificationsNewCase ?? true} onChange={(v) => updatePrefs({ notificationsNewCase: v })} />
              <NotificationToggle label="New email alerts" checked={prefs?.notificationsNewEmail ?? false} onChange={(v) => updatePrefs({ notificationsNewEmail: v })} />
              <NotificationToggle label="Sync failure alerts" checked={prefs?.notificationsSyncFailure ?? true} onChange={(v) => updatePrefs({ notificationsSyncFailure: v })} />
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
}: {
  icon: typeof Database
  title: string
  description: string
  fields: { label: string; value: string; type: string; onChange: (v: string) => void }[]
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
                <SelectTrigger className="w-full"><SelectValue placeholder="Select model" /></SelectTrigger>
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
          <Button variant="outline" size="sm" className="gap-2" disabled={testing} onClick={() => onTest(testKey)}>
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

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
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
