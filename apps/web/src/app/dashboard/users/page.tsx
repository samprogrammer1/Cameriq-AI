'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { apiFetch, ApiError } from '@/lib/api-client';
import { ACTION_META_MAP } from '@/lib/permission-labels';

interface UserItem {
  id: string;
  email: string;
  fullName: string;
  status: 'ACTIVE' | 'SUSPENDED';
  userRoles: Array<{
    role: { id: string; name: string; slug: string };
    site: { id: string; name: string } | null;
  }>;
}

interface RoleItem {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
  description: string | null;
  rolePermissions: Array<{ permission: { action: string } }>;
}

interface SiteItem {
  id: string;
  name: string;
}

interface OrgEntitlements {
  subscription: {
    planCode: string;
    maxCameras: number;
    maxUsers: number;
  } | null;
  usage: { users: number; cameras: number };
  allowedActions: string[];
}

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAddUser, setShowAddUser] = useState(false);
  const [showAddRole, setShowAddRole] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [confirmSuspendUser, setConfirmSuspendUser] = useState<UserItem | null>(null);

  // Add User state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleSlug, setRoleSlug] = useState('supervisor');
  const [siteId, setSiteId] = useState('');

  // Edit User state
  const [editRoleSlug, setEditRoleSlug] = useState('supervisor');
  const [editSiteId, setEditSiteId] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'SUSPENDED'>('ACTIVE');

  // Add / Edit Custom Role state
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [roleActions, setRoleActions] = useState<string[]>(['VIEW_LIVE', 'VIEW_EVENTS']);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['org-users'],
    queryFn: () => apiFetch<UserItem[]>('/org/users'),
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['org-roles'],
    queryFn: () => apiFetch<RoleItem[]>('/org/roles'),
  });

  const { data: sites = [] } = useQuery({
    queryKey: ['org-sites'],
    queryFn: () => apiFetch<SiteItem[]>('/org/sites'),
  });

  const { data: entitlements } = useQuery({
    queryKey: ['org-entitlements'],
    queryFn: () => apiFetch<OrgEntitlements>('/org/entitlements'),
  });

  const createUserMutation = useMutation({
    mutationFn: () =>
      apiFetch('/org/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          password,
          roleSlug,
          ...(siteId ? { siteId } : {}),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
      queryClient.invalidateQueries({ queryKey: ['org-entitlements'] });
      setShowAddUser(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setFeedback('New team member added and role assigned.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to create user'),
  });

  const updateUserMutation = useMutation({
    mutationFn: (override?: { userId: string; status: 'ACTIVE' | 'SUSPENDED' }) => {
      const targetId = override?.userId ?? editingUser?.id;
      if (!targetId) throw new Error('No user selected');
      return apiFetch(`/org/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(
          override
            ? { status: override.status }
            : {
                status: editStatus,
                roleSlug: editRoleSlug,
                siteId: editSiteId || null,
              },
        ),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-users'] });
      setEditingUser(null);
      setConfirmSuspendUser(null);
      setFeedback('Team member access updated.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to update user'),
  });

  const saveRoleMutation = useMutation({
    mutationFn: () =>
      editingRole
        ? apiFetch(`/org/roles/${editingRole.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              name: roleName,
              description: roleDesc || undefined,
              actions: roleActions,
            }),
          })
        : apiFetch('/org/roles', {
            method: 'POST',
            body: JSON.stringify({
              name: roleName,
              description: roleDesc || undefined,
              actions: roleActions,
            }),
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-roles'] });
      setShowAddRole(false);
      setEditingRole(null);
      setRoleName('');
      setRoleDesc('');
      setFeedback(editingRole ? 'Custom role updated.' : 'Custom role created.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to save role'),
  });

  const allowedActions = entitlements?.allowedActions ?? [];
  const maxUsers = entitlements?.subscription?.maxUsers ?? 20;
  const usedUsers = entitlements?.usage.users ?? users.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Team Members &amp; Access Roles</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Create separate logins for staff at different gates, plants, or offices and control what they can view or do.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddRole(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold hover:bg-[var(--border)]/30"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Custom Role
          </button>
          <button
            type="button"
            onClick={() => setShowAddUser(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white shadow-theme-sm hover:opacity-90"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Team Member
          </button>
        </div>
      </div>

      {/* Simple Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-theme-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--muted)]">Team Accounts Used</span>
            <Users className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 text-xl font-bold">
            {usedUsers} <span className="text-sm font-normal text-[var(--muted)]">/ {maxUsers}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-theme-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--muted)]">Locations / Sites</span>
            <Building2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-xl font-bold">{sites.length}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-theme-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--muted)]">Configured Roles</span>
            <ShieldCheck className="h-4 w-4 text-purple-500" />
          </div>
          <p className="mt-2 text-xl font-bold">{roles.length}</p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-4 py-2.5 text-sm">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-theme-sm">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="text-sm font-semibold">Staff Accounts</h2>
        </div>

        {isLoading ? (
          <div className="p-6 text-sm text-[var(--muted)]">Loading team members...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--bg)]/50 text-xs uppercase text-[var(--muted)]">
                <tr>
                  <th className="px-5 py-3">Person</th>
                  <th className="px-5 py-3">Role &amp; Assigned Location</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[var(--bg)]/40">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold">{u.fullName}</p>
                      <p className="text-xs text-[var(--muted)]">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.userRoles.map((ur, i) => (
                        <span
                          key={i}
                          className="mr-1.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent)]/10 px-2.5 py-1 text-xs font-medium text-[var(--accent)]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {ur.role.name}
                          {ur.site ? ` · ${ur.site.name}` : ' · All Locations'}
                        </span>
                      ))}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-red-500/15 text-red-500'
                        }`}
                      >
                        {u.status === 'ACTIVE' ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser(u);
                            setEditStatus(u.status);
                            setEditRoleSlug(u.userRoles[0]?.role.slug ?? 'supervisor');
                            setEditSiteId(u.userRoles[0]?.site?.id ?? '');
                          }}
                          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--border)]/40"
                        >
                          Change Role / Location
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSuspendUser(u)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                            u.status === 'ACTIVE'
                              ? 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                              : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Roles Summary */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-theme-sm">
        <h2 className="mb-3 text-sm font-semibold">Available Roles ({roles.length})</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{r.name}</p>
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-[var(--border)] px-2 py-0.5 text-[10px] font-medium">
                    {r.isSystem ? 'Default' : 'Custom'}
                  </span>
                  {r.slug !== 'org_owner' && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRole(r);
                        setRoleName(r.name);
                        setRoleDesc(r.description ?? '');
                        setRoleActions(r.rolePermissions.map((rp) => rp.permission.action));
                        setShowAddRole(true);
                      }}
                      className="rounded border border-[var(--border)] px-2 py-0.5 text-[10px] font-medium hover:bg-[var(--border)]/40"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
              {r.description && <p className="mt-1 text-xs text-[var(--muted)]">{r.description}</p>}
              <div className="mt-2.5 flex flex-wrap gap-1">
                {r.rolePermissions.slice(0, 4).map((rp, idx) => (
                  <span key={idx} className="rounded bg-[var(--accent)]/10 px-2 py-0.5 text-[10px] text-[var(--accent)]">
                    {ACTION_META_MAP.get(rp.permission.action)?.label ?? rp.permission.action}
                  </span>
                ))}
                {r.rolePermissions.length > 4 && (
                  <span className="text-[10px] text-[var(--muted)]">
                    +{r.rolePermissions.length - 4} more
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add User Modal */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="tab-transition w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-md">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Add Team Member</h3>
                <p className="text-xs text-[var(--muted)]">Create a login for a staff member or site operator</p>
              </div>
              <button type="button" onClick={() => setShowAddUser(false)}>
                <X className="h-4 w-4 text-[var(--muted)]" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createUserMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-medium">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ramesh Kumar (Gate 2)"
                  className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Work Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ramesh@company.com"
                  className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Login Password (min 8 chars)</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Role</label>
                  <select
                    value={roleSlug}
                    onChange={(e) => setRoleSlug(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.slug}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Location / Site</label>
                  <select
                    value={siteId}
                    onChange={(e) => setSiteId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                  >
                    <option value="">All Locations</option>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createUserMutation.isPending}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {createUserMutation.isPending ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="tab-transition w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-md">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">{editingUser.fullName}</h3>
                <p className="text-xs text-[var(--muted)]">Update assigned role or location</p>
              </div>
              <button type="button" onClick={() => setEditingUser(null)}>
                <X className="h-4 w-4 text-[var(--muted)]" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Role</label>
                <select
                  value={editRoleSlug}
                  onChange={(e) => setEditRoleSlug(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.slug}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Location / Site</label>
                <select
                  value={editSiteId}
                  onChange={(e) => setEditSiteId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                >
                  <option value="">All Locations</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => updateUserMutation.mutate(undefined)}
                  disabled={updateUserMutation.isPending}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {updateUserMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Custom Role Modal with Plain-English Labels */}
      {showAddRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="tab-transition max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-theme-md">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  {editingRole ? `Edit Role: ${editingRole.name}` : 'Create Custom Role'}
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  Choose exactly what this role is allowed to do (within your company&apos;s package)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddRole(false);
                  setEditingRole(null);
                }}
              >
                <X className="h-4 w-4 text-[var(--muted)]" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveRoleMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Role Name</label>
                  <input
                    required
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="Warehouse Floor Operator"
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Short Description</label>
                  <input
                    value={roleDesc}
                    onChange={(e) => setRoleDesc(e.target.value)}
                    placeholder="Monitors live cameras & safety alerts"
                    className="w-full rounded-xl border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold">
                  What can people with this role do?
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {allowedActions.map((act) => {
                    const checked = roleActions.includes(act);
                    const meta = ACTION_META_MAP.get(act);
                    return (
                      <button
                        key={act}
                        type="button"
                        onClick={() =>
                          setRoleActions((prev) =>
                            prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act],
                          )
                        }
                        className={`flex items-start justify-between rounded-xl border p-3 text-left transition ${
                          checked
                            ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                            : 'border-[var(--border)] hover:bg-[var(--border)]/20'
                        }`}
                      >
                        <div className="pr-2">
                          <p className="text-xs font-semibold text-[var(--text)]">
                            {meta?.label ?? act}
                          </p>
                          {meta?.description && (
                            <p className="mt-0.5 text-[11px] text-[var(--muted)]">{meta.description}</p>
                          )}
                        </div>
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            checked
                              ? 'bg-[var(--accent)] text-white'
                              : 'border border-[var(--border)] text-[var(--muted)]'
                          }`}
                        >
                          {checked ? '✓' : '+'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddRole(false);
                    setEditingRole(null);
                  }}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveRoleMutation.isPending || roleActions.length === 0}
                  className="rounded-xl bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white"
                >
                  {saveRoleMutation.isPending
                    ? 'Saving...'
                    : editingRole
                      ? 'Save Role Changes'
                      : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Suspend / Activate Confirmation Modal */}
      <ConfirmModal
        open={Boolean(confirmSuspendUser)}
        title={
          confirmSuspendUser?.status === 'ACTIVE'
            ? `Suspend ${confirmSuspendUser?.fullName}?`
            : `Activate ${confirmSuspendUser?.fullName}?`
        }
        description={
          confirmSuspendUser?.status === 'ACTIVE'
            ? 'This team member will immediately lose access to all cameras and alerts until reactivated.'
            : 'This team member will regain access to their assigned cameras and alerts.'
        }
        confirmLabel={confirmSuspendUser?.status === 'ACTIVE' ? 'Yes, Suspend' : 'Yes, Activate'}
        variant={confirmSuspendUser?.status === 'ACTIVE' ? 'danger' : 'success'}
        loading={updateUserMutation.isPending}
        onCancel={() => setConfirmSuspendUser(null)}
        onConfirm={() => {
          if (!confirmSuspendUser) return;
          updateUserMutation.mutate({
            userId: confirmSuspendUser.id,
            status: confirmSuspendUser.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
          });
        }}
      />
    </div>
  );
}
