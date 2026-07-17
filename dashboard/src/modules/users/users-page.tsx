import { useState, useEffect, useCallback, type FormEvent } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { UserPlus, KeyRound, Power } from "lucide-react"
import { toast } from "sonner"
import { getUsers, createUser, updateUser, resetUserPassword, type UserDto } from "@/lib/api-client"
import { formatRelative } from "@/lib/mock-api"
import { errorMessage } from "@/lib/utils"

const roles = ["Lead", "Dev", "Viewer"]

export function UsersPage() {
  const [users, setUsers] = useState<UserDto[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editUser, setEditUser] = useState<UserDto | null>(null)
  const [resetUser, setResetUser] = useState<UserDto | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setUsers(await getUsers())
    } catch (err: unknown) {
      toast.error("Failed to load users: " + errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-heading text-xl font-semibold">User Management</h2>
          <p className="text-sm text-muted-foreground">Create and manage Lead, Dev, and Viewer accounts.</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger render={<Button className="gap-2"><UserPlus className="size-4" /> Add User</Button>} />
          <DialogContent>
            <CreateUserForm
              onCreated={() => {
                setCreateOpen(false)
                load()
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.displayName}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {u.roles.map((r) => (
                        <Badge key={r} variant={r === "Lead" ? "default" : "secondary"}>{r}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.isActive ? "default" : "secondary"}>{u.isActive ? "Active" : "Disabled"}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatRelative(new Date(u.createdAt))}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditUser(u)}>Edit</Button>
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => setResetUser(u)}>
                        <KeyRound className="size-3.5" /> Password
                      </Button>
                      {u.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-2"
                          onClick={async () => {
                            try {
                              await updateUser(u.id, { isActive: false })
                              toast.success("User disabled")
                              load()
                            } catch (err: unknown) {
                              toast.error(errorMessage(err, "Failed to disable user"))
                            }
                          }}
                        >
                          <Power className="size-3.5" /> Disable
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!editUser} onOpenChange={(open) => !open && setEditUser(null)}>
        <DialogContent>
          {editUser && (
            <EditUserForm
              user={editUser}
              onSaved={() => {
                setEditUser(null)
                load()
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!resetUser} onOpenChange={(open) => !open && setResetUser(null)}>
        <DialogContent>
          {resetUser && (
            <ResetPasswordForm
              user={resetUser}
              onSaved={() => setResetUser(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CreateUserForm({ onCreated }: { onCreated: () => void }) {
  const [email, setEmail] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState("Dev")
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await createUser({ email: email.trim(), password, displayName: displayName.trim() || undefined, role })
      toast.success("User created")
      onCreated()
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to create user"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Add User</DialogTitle>
        <DialogDescription>Create a new account and assign a role.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3 py-4">
        <div className="flex flex-col gap-1.5">
          <Label>Email</Label>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Display Name</Label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Optional" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Password</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Role</Label>
          <Select value={role} onValueChange={(v) => v && setRole(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={saving}>{saving ? "Creating..." : "Create User"}</Button>
      </DialogFooter>
    </form>
  )
}

function EditUserForm({ user, onSaved }: { user: UserDto; onSaved: () => void }) {
  const [displayName, setDisplayName] = useState(user.displayName)
  const [role, setRole] = useState(user.roles[0] ?? "Dev")
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateUser(user.id, { displayName: displayName.trim() || undefined, role })
      toast.success("User updated")
      onSaved()
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to update user"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit {user.email}</DialogTitle>
        <DialogDescription>Update display name and role.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3 py-4">
        <div className="flex flex-col gap-1.5">
          <Label>Display Name</Label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Role</Label>
          <Select value={role} onValueChange={(v) => v && setRole(v)}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <DialogFooter>
        <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
      </DialogFooter>
    </>
  )
}

function ResetPasswordForm({ user, onSaved }: { user: UserDto; onSaved: () => void }) {
  const [password, setPassword] = useState("")
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await resetUserPassword(user.id, password)
      toast.success("Password reset")
      onSaved()
    } catch (err: unknown) {
      toast.error(errorMessage(err, "Failed to reset password"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Reset password for {user.email}</DialogTitle>
        <DialogDescription>Set a new temporary password. The user should change it after signing in.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-3 py-4">
        <div className="flex flex-col gap-1.5">
          <Label>New Password</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </div>
      </div>
      <DialogFooter>
        <Button onClick={handleSave} disabled={saving || password.length < 8}>{saving ? "Saving..." : "Reset Password"}</Button>
      </DialogFooter>
    </>
  )
}

export default UsersPage
