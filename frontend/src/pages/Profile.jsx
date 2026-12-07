import { useState, useEffect } from 'react'
import { UserCircle, Loader2, Check, Shield } from 'lucide-react'
import Button from '../components/Button'
import { useAuth } from '../hooks/useAuth'
import { apiRequest } from '../services/api/client'

export default function Profile() {
  const { user, refreshUser } = useAuth()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest('/api/profile/me')
      .then((data) => {
        setName(data.name || user?.fullName || '')
        setEmail(data.email || user?.email || '')
      })
      .catch(() => {
        setName(user?.fullName || '')
        setEmail(user?.email || '')
      })
      .finally(() => setLoading(false))
  }, [user?.fullName, user?.email])

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!name.trim()) {
      setError('Full name cannot be blank.')
      return
    }
    setSaving(true)
    try {
      await apiRequest('/api/profile/me', {
        method: 'PATCH',
        body: { name: name.trim(), email: email.trim() },
      })
      await refreshUser()
      setSuccess('Profile updated successfully.')
      setTimeout(() => setSuccess(''), 3500)
    } catch (err) {
      setError(err.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 size={24} className="animate-spin text-cyber" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Profile</h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Manage your account identity and active session details.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-border-subtle bg-obsidian-850 p-6 shadow-panel space-y-5"
      >
        <div className="flex items-center gap-3 border-b border-border-subtle pb-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyber-indigo/20 text-indigo-300">
            <UserCircle size={24} />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{name || 'User'}</p>
            <p className="text-xs text-slate-400">{email}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-slate-300">
              Full Name
            </label>
            <input
              id="profile-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
              className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white outline-none focus:border-cyber"
            />
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-xs font-medium text-slate-300">
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white outline-none focus:border-cyber"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}
        {success && (
          <p className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <Check size={14} /> {success}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </Button>
        </div>
      </form>

      <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel flex items-start gap-3">
        <Shield size={18} className="mt-0.5 shrink-0 text-cyber" />
        <div className="text-xs text-slate-400 space-y-1">
          <p className="font-semibold text-slate-200">Session &amp; Ownership Isolation</p>
          <p>
            Your projects, code reviews, findings, and notifications are scoped strictly to your
            authenticated account via server-side ownership checks and CSRF-protected HTTP-only sessions.
          </p>
        </div>
      </div>
    </div>
  )
}
