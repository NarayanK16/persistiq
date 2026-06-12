import { useState, useEffect } from 'react'
import {
  ShieldCheck, UserCheck, UserX, Loader2, RefreshCw,
  Crown, Users, Clock, Check, X, Trash2,
} from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'
import { adminApi } from '@/lib/api'
import toast from 'react-hot-toast'

interface UserProfile {
  id: string; email: string; role: string
  is_approved: boolean; full_name: string; created_at: string
}

const ROLE_BADGE: Record<string, string> = {
  admin:   'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400',
  teacher: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  student: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
}

// ─── Mock data for offline/demo ─────────────────────────────────────────────
// Removed — always load real data from Supabase

export default function AdminPanel() {
  const [users,    setUsers]    = useState<UserProfile[]>([])
  const [loading,  setLoading]  = useState(true)
  const [actingOn, setActingOn] = useState<string | null>(null)
  const [filter,   setFilter]   = useState<'all' | 'pending' | 'approved'>('all')
  const [error,    setError]    = useState<string | null>(null)

  async function fetchUsers() {
    setLoading(true)
    setError(null)
    try {
      const data = await adminApi.getUsers()
      setUsers(data.users ?? [])
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Could not load users. Check backend connection.'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUsers() }, [])

  async function toggleApproval(user: UserProfile) {
    setActingOn(user.id)
    try {
      await adminApi.approveUser(user.id, !user.is_approved)
      setUsers((prev) => prev.map((u) =>
        u.id === user.id ? { ...u, is_approved: !u.is_approved } : u
      ))
      toast.success(`${user.full_name ?? user.email} ${!user.is_approved ? 'approved ✅' : 'access revoked'}.`)
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Failed to update approval. Try again.'
      toast.error(msg)
    } finally {
      setActingOn(null)
    }
  }

  async function changeRole(user: UserProfile, role: string) {
    setActingOn(user.id)
    try {
      await adminApi.changeRole(user.id, role)
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, role } : u))
      toast.success(`${user.full_name}'s role updated to ${role}.`)
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to update role.')
    } finally {
      setActingOn(null)
    }
  }

  async function deleteUser(user: UserProfile) {
    if (!confirm(`Delete ${user.full_name ?? user.email}? This cannot be undone.`)) return
    setActingOn(user.id)
    try {
      await adminApi.deleteUser(user.id)
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
      toast.success('User deleted.')
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to delete user.')
    } finally {
      setActingOn(null)
    }
  }

  const filtered = users.filter((u) => {
    if (filter === 'pending')  return !u.is_approved
    if (filter === 'approved') return u.is_approved
    return true
  })

  const pending  = users.filter((u) => !u.is_approved).length
  const approved = users.filter((u) => u.is_approved).length

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-slate-900 dark:text-white">Admin Panel</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Manage user access and roles</p>
        </div>
        <button onClick={fetchUsers} className="btn-secondary gap-1.5">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 stagger-children">
        {[
          { label: 'Total Users',   value: users.length,  icon: Users,      bg: 'bg-blue-50 dark:bg-blue-900/20',    color: 'text-blue-600' },
          { label: 'Pending',       value: pending,       icon: Clock,      bg: 'bg-amber-50 dark:bg-amber-900/20',  color: 'text-amber-600' },
          { label: 'Approved',      value: approved,      icon: UserCheck,  bg: 'bg-emerald-50 dark:bg-emerald-900/20', color: 'text-emerald-600' },
        ].map((s) => (
          <div key={s.label} className="card p-4 flex items-center gap-4 animate-slide-up">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', s.bg)}>
              <s.icon className={cn('w-5 h-5', s.color)} />
            </div>
            <div>
              <p className="text-xl font-bold text-slate-900 dark:text-white font-display">{s.value}</p>
              <p className="text-xs text-slate-400">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pending approval alert */}
      {pending > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10 px-4 py-3 flex items-center gap-3 animate-fade-in">
          <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-400">
            <strong>{pending} user{pending !== 1 ? 's' : ''}</strong> awaiting your approval. Review and toggle access below.
          </p>
        </div>
      )}

      {/* User table */}
      <div className="card">
        {/* Table header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center gap-3 flex-wrap">
          <h2 className="section-title flex-1">Registered Users</h2>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
            {(['all', 'pending', 'approved'] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={cn(
                  'text-xs px-3 py-1 rounded-md capitalize transition-all',
                  filter === f
                    ? 'bg-white dark:bg-slate-600 shadow-sm font-medium text-slate-800 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700',
                )}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
            <p className="text-sm text-red-500">{error}</p>
            <button onClick={fetchUsers} className="btn-secondary text-xs gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">User</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Role</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Joined</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-10 text-slate-400">No users found.</td></tr>
                ) : filtered.map((user, i) => (
                  <tr key={user.id} className="animate-fade-in" style={{ animationDelay: `${i * 30}ms` }}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-violet-500 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-bold text-white">
                            {(user.full_name ?? user.email).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-slate-800 dark:text-slate-200">{user.full_name ?? '—'}</p>
                          <p className="text-xs text-slate-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select
                        value={user.role}
                        disabled={actingOn === user.id}
                        onChange={(e) => changeRole(user, e.target.value)}
                        className={cn(
                          'text-xs font-semibold px-2 py-1 rounded-full border-0 cursor-pointer focus:ring-2 focus:ring-blue-500 outline-none',
                          ROLE_BADGE[user.role] ?? ROLE_BADGE.student,
                        )}
                      >
                        <option value="student">student</option>
                        <option value="teacher">teacher</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>
                      {user.is_approved ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
                          <Check className="w-3 h-3" /> Approved
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 animate-pulse-risk">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </td>
                    <td className="text-xs text-slate-400">{formatDate(user.created_at)}</td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => toggleApproval(user)}
                          disabled={actingOn === user.id}
                          title={user.is_approved ? 'Revoke access' : 'Approve user'}
                          className={cn(
                            'p-1.5 rounded-md transition-colors disabled:opacity-40',
                            user.is_approved
                              ? 'hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500'
                              : 'hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-slate-400 hover:text-emerald-600',
                          )}
                        >
                          {actingOn === user.id
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : user.is_approved ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />
                          }
                        </button>
                        <button
                          onClick={() => deleteUser(user)}
                          disabled={actingOn === user.id}
                          title="Delete user"
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Admin note */}
      <div className="rounded-xl border border-violet-100 dark:border-violet-900/40 bg-violet-50 dark:bg-violet-900/10 p-4 flex items-start gap-3">
        <Crown className="w-4 h-4 text-violet-500 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-xs font-semibold text-violet-700 dark:text-violet-300 mb-1">Admin Gate — Narayan</p>
          <p className="text-xs text-violet-600/80 dark:text-violet-400/80 leading-relaxed">
            All new registrations are blocked by default (<code className="font-mono">is_approved = false</code>). 
            Toggle the ✓ button to grant access. Role changes take effect immediately.
            Admin accounts can only be created directly in the Supabase dashboard.
          </p>
        </div>
      </div>
    </div>
  )
}
