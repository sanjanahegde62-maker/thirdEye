import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Loader2, Lock, Mail, User } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!fullName.trim()) {
      setError('Full name is required.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await register(fullName.trim(), email.trim(), password)
      navigate('/dashboard/overview', { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-obsidian-950 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-obsidian-850 p-7 shadow-elevated">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyber/15 border border-cyber/30 text-cyber">
            <Eye size={18} strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">Create ThirdEye Account</h1>
            <p className="text-xs text-slate-400">Set up your private security workspace</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300">
              Full name
            </label>
            <div className="relative mt-1.5">
              <User size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                maxLength={100}
                required
                className="w-full rounded-lg border border-border bg-obsidian-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300">
              Email address
            </label>
            <div className="relative mt-1.5">
              <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="w-full rounded-lg border border-border bg-obsidian-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300">
              Password <span className="text-slate-500">(min 8 chars)</span>
            </label>
            <div className="relative mt-1.5">
              <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
                className="w-full rounded-lg border border-border bg-obsidian-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-medium text-slate-300">
              Confirm password
            </label>
            <div className="relative mt-1.5">
              <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                id="reg-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                minLength={8}
                required
                className="w-full rounded-lg border border-border bg-obsidian-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyber px-4 py-2.5 text-sm font-semibold text-obsidian-950 hover:bg-cyber-hover transition-colors disabled:opacity-50"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-cyber hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
