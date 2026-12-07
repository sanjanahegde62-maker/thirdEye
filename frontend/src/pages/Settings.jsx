import { useState, useEffect } from 'react'
import { Loader2, Check, Bell, Lock } from 'lucide-react'
import Button from '../components/Button'
import { apiRequest } from '../services/api/client'

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-50 ${
        checked ? 'bg-cyber' : 'bg-obsidian-700'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

export default function Settings() {
  const [reviewCompleted, setReviewCompleted] = useState(true)
  const [newFindings, setNewFindings] = useState(true)
  const [testsGenerated, setTestsGenerated] = useState(true)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest('/api/settings')
      .then((data) => {
        setReviewCompleted(data.preferences?.reviewCompleted ?? true)
        setNewFindings(data.preferences?.newFindings ?? true)
        setTestsGenerated(data.preferences?.testsGenerated ?? true)
      })
      .catch((err) => setError(err.message || 'Failed to load settings.'))
      .finally(() => setLoading(false))
  }, [])

  const handleSavePrefs = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await apiRequest('/api/settings/preferences', {
        method: 'PATCH',
        body: { reviewCompleted, newFindings, testsGenerated },
      })
      setSuccess('Notification preferences saved.')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err.message || 'Failed to save preferences.')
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

  const prefRows = [
    {
      label: 'Review completed',
      desc: 'Notify when asynchronous static analysis finishes for a submitted diff.',
      checked: reviewCompleted,
      onChange: setReviewCompleted,
    },
    {
      label: 'New security findings',
      desc: 'Notify when vulnerabilities are detected in a review.',
      checked: newFindings,
      onChange: setNewFindings,
    },
    {
      label: 'Generated test scaffolds',
      desc: 'Notify when regression test templates are generated for a review.',
      checked: testsGenerated,
      onChange: setTestsGenerated,
    },
  ]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Settings</h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Configure workspace notification preferences and security defaults.
        </p>
      </div>

      <form
        onSubmit={handleSavePrefs}
        className="rounded-xl border border-border-subtle bg-obsidian-850 p-6 shadow-panel space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
          <Bell size={16} className="text-cyber" />
          <h2 className="text-sm font-semibold text-white">Notification Preferences</h2>
        </div>

        <div className="divide-y divide-border-subtle">
          {prefRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-xs font-medium text-slate-200">{row.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{row.desc}</p>
              </div>
              <Toggle
                label={row.label}
                checked={row.checked}
                onChange={row.onChange}
                disabled={saving}
              />
            </div>
          ))}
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
            {saving ? 'Saving...' : 'Save Preferences'}
          </Button>
        </div>
      </form>

      <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-6 shadow-panel space-y-3">
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-cyber" />
          <h2 className="text-sm font-semibold text-white">Security Policy</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-border-subtle bg-obsidian-900/70 p-3">
            <p className="text-slate-500">Authentication</p>
            <p className="mt-1 font-medium text-slate-200">HTTP-Only Session + BCrypt</p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-obsidian-900/70 p-3">
            <p className="text-slate-500">CSRF Protection</p>
            <p className="mt-1 font-medium text-emerald-400">Double-Submit Cookie Active</p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-obsidian-900/70 p-3">
            <p className="text-slate-500">Auth Rate Limiting</p>
            <p className="mt-1 font-medium text-slate-200">Enabled (Login &amp; Register)</p>
          </div>
        </div>
      </div>
    </div>
  )
}
