import { useState, useEffect, useCallback } from 'react'
import { useOutletContext, useNavigate } from 'react-router-dom'
import {
  FolderGit2,
  ShieldAlert,
  EyeOff,
  GitPullRequest,
  Check,
  Loader2,
  Circle,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react'
import Button from '../components/Button'
import StatCard from '../components/StatCard'
import ProgressRing from '../components/ProgressRing'
import SeverityBadge, { StatusBadge } from '../components/SeverityBadge'
import { getDashboardSummary } from '../services/api/dashboard'
import { getReviewsByProject, triggerAnalysis } from '../services/api/reviews'
import { getFindingsByReview } from '../services/api/findings'

function buildStages(status, progress) {
  const p = progress ?? 0
  if (status === 'PENDING') {
    return [
      { id: 'parse', label: 'Parsing changeset', state: 'active' },
      { id: 'static', label: 'Static analysis', state: 'pending' },
      { id: 'security', label: 'Security scan', state: 'pending' },
      { id: 'findings', label: 'Generating findings', state: 'pending' },
      { id: 'report', label: 'Compiling report', state: 'pending' },
    ]
  }
  if (status === 'ANALYZING') {
    return [
      { id: 'parse', label: 'Parsing changeset', state: p >= 30 ? 'done' : 'active' },
      { id: 'static', label: 'Static analysis', state: p >= 50 ? 'done' : p >= 30 ? 'active' : 'pending' },
      { id: 'security', label: 'Security scan', state: p >= 65 ? 'done' : p >= 50 ? 'active' : 'pending' },
      { id: 'findings', label: 'Generating findings', state: p >= 80 ? 'done' : p >= 65 ? 'active' : 'pending' },
      { id: 'report', label: 'Compiling report', state: p >= 100 ? 'done' : p >= 80 ? 'active' : 'pending' },
    ]
  }
  if (status === 'COMPLETED') {
    return [
      { id: 'parse', label: 'Parsing changeset', state: 'done' },
      { id: 'static', label: 'Static analysis', state: 'done' },
      { id: 'security', label: 'Security scan', state: 'done' },
      { id: 'findings', label: 'Generating findings', state: 'done' },
      { id: 'report', label: 'Compiling report', state: 'done' },
    ]
  }
  return [
    { id: 'parse', label: 'Parsing changeset', state: 'done' },
    { id: 'static', label: 'Static analysis', state: 'pending' },
    { id: 'security', label: 'Security scan', state: 'pending' },
    { id: 'findings', label: 'Generating findings', state: 'pending' },
    { id: 'report', label: 'Analysis failed', state: 'pending' },
  ]
}

export default function Overview() {
  const { activeProject } = useOutletContext()
  const navigate = useNavigate()

  const [summary, setSummary] = useState(null)
  const [latestReview, setLatestReview] = useState(null)
  const [latestFindings, setLatestFindings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retrying, setRetrying] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      const [dashData, projReviews] = await Promise.all([
        getDashboardSummary(),
        activeProject?.id ? getReviewsByProject(activeProject.id) : Promise.resolve([]),
      ])
      setSummary(dashData)
      if (projReviews && projReviews.length > 0) {
        const latest = projReviews.reduce((a, b) => (a.id > b.id ? a : b))
        setLatestReview(latest)
        if (latest.status === 'COMPLETED' || latest.status === 'FAILED') {
          const f = await getFindingsByReview(latest.id)
          setLatestFindings(f || [])
        } else {
          setLatestFindings([])
        }
      } else {
        setLatestReview(null)
        setLatestFindings([])
      }
      setError('')
    } catch (err) {
      setError(err.message || 'Failed to load dashboard metrics.')
    } finally {
      setLoading(false)
    }
  }, [activeProject?.id])

  useEffect(() => {
    setLoading(true)
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (!latestReview) return
    if (latestReview.status === 'COMPLETED' || latestReview.status === 'FAILED') return
    const id = setInterval(loadAll, 2500)
    return () => clearInterval(id)
  }, [latestReview, loadAll])

  const handleRerun = async () => {
    if (!latestReview) return
    setRetrying(true)
    try {
      const updated = await triggerAnalysis(latestReview.id)
      setLatestReview(updated)
      setLatestFindings([])
    } catch (err) {
      setError(err.message || 'Failed to re-run analysis.')
    } finally {
      setRetrying(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 size={24} className="animate-spin text-cyber" />
      </div>
    )
  }

  if (error && !summary) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
        {error}
      </div>
    )
  }

  const sevCounts = summary?.severityCounts || { critical: 0, high: 0, medium: 0, low: 0 }
  const totalActive = summary?.activeFindings ?? 0
  const sevBars = [
    { key: 'critical', label: 'Crit', count: sevCounts.critical ?? 0, color: 'bg-red-500' },
    { key: 'high', label: 'High', count: sevCounts.high ?? 0, color: 'bg-orange-500' },
    { key: 'medium', label: 'Med', count: sevCounts.medium ?? 0, color: 'bg-yellow-500' },
    { key: 'low', label: 'Low', count: sevCounts.low ?? 0, color: 'bg-sky-500' },
  ]
  const maxSev = Math.max(1, ...sevBars.map((b) => b.count))

  const categoryEntries = Object.entries(summary?.categoryCounts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)

  const stages = latestReview ? buildStages(latestReview.status, latestReview.progress) : []
  const isRunning = latestReview && (latestReview.status === 'PENDING' || latestReview.status === 'ANALYZING')
  const activeReviewFindings = latestFindings.filter((f) => !f.ignored)

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Security Overview</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Workspace posture across {summary?.totalProjects ?? 0} project
            {summary?.totalProjects === 1 ? '' : 's'} · Active focus:{' '}
            <span className="text-slate-200 font-medium">{activeProject?.name}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={() => navigate('/dashboard/findings')}>
            All Findings
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/dashboard/reviews')}>
            New Code Review
          </Button>
        </div>
      </div>

      {/* Top 4-card KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Vulnerabilities"
          value={totalActive}
          sub={`${sevCounts.critical ?? 0} critical`}
          icon={ShieldAlert}
          accent={sevCounts.critical > 0 ? 'critical' : 'default'}
        >
          {/* Mini severity bar chart */}
          <div className="flex items-end gap-1.5 h-10 pt-1">
            {sevBars.map((b) => (
              <div key={b.key} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full bg-obsidian-900 rounded-sm h-6 flex items-end overflow-hidden">
                  <div
                    className={`w-full ${b.color} rounded-sm transition-all`}
                    style={{ height: `${Math.max(b.count > 0 ? 18 : 4, (b.count / maxSev) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-500">{b.label}</span>
              </div>
            ))}
          </div>
        </StatCard>

        <StatCard
          label="Code Reviews"
          value={summary?.totalReviews ?? 0}
          sub={`${summary?.completedReviews ?? 0} completed`}
          icon={GitPullRequest}
          accent="cyber"
        >
          <div className="flex items-center justify-between text-xs text-slate-400 border-t border-border-subtle pt-2.5">
            <span>In queue / analyzing</span>
            <span className="font-mono font-medium text-slate-200">{summary?.activeReviews ?? 0}</span>
          </div>
        </StatCard>

        <StatCard
          label="Suppressed Findings"
          value={summary?.ignoredFindings ?? 0}
          sub="Excluded from active risk"
          icon={EyeOff}
        >
          <div className="flex items-center justify-between text-xs text-slate-400 border-t border-border-subtle pt-2.5">
            <span>Total tracked projects</span>
            <span className="font-mono font-medium text-slate-200">{summary?.totalProjects ?? 0}</span>
          </div>
        </StatCard>

        <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-4 shadow-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Findings by Category</span>
            <FolderGit2 size={14} className="text-slate-500" />
          </div>
          <div className="mt-3 space-y-2">
            {categoryEntries.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No active findings recorded.</p>
            ) : (
              categoryEntries.map(([cat, count]) => {
                const pct = totalActive > 0 ? Math.round((count / totalActive) * 100) : 0
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-300 truncate">{cat}</span>
                      <span className="font-mono text-slate-400 tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-obsidian-900 overflow-hidden">
                      <div className="h-full rounded-full bg-cyber" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Active Project Latest Review Pipeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-white">
                  Latest Review — {activeProject?.name}
                </h2>
                {latestReview && <StatusBadge status={latestReview.status} />}
              </div>
              {latestReview ? (
                <p className="mt-1 text-xs text-slate-400">
                  Review #{latestReview.id} · {latestReview.title}
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-400">No code reviews submitted for this project yet.</p>
              )}
            </div>

            {latestReview && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={RefreshCw}
                  onClick={handleRerun}
                  disabled={retrying || isRunning}
                >
                  {retrying ? 'Queuing...' : 'Re-run Analysis'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/dashboard/findings')}
                >
                  Findings <ArrowRight size={13} />
                </Button>
              </div>
            )}
          </div>

          {!latestReview ? (
            <div className="py-10 text-center">
              <p className="text-xs text-slate-400">
                Submit a code diff to run static security analysis on{' '}
                <strong className="text-slate-200">{activeProject?.name}</strong>.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-4"
                onClick={() => navigate('/dashboard/reviews')}
              >
                Submit Code Diff
              </Button>
            </div>
          ) : (
            <div className="mt-5 flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <ProgressRing
                progress={latestReview.progress ?? 0}
                size={96}
                sub={latestReview.status === 'COMPLETED' ? 'done' : 'progress'}
                tone={latestReview.status === 'FAILED' ? 'critical' : 'cyber'}
              />
              <div className="flex-1 w-full space-y-2.5">
                {stages.map((st) => (
                  <div key={st.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full ${
                          st.state === 'done'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : st.state === 'active'
                            ? 'bg-cyber/20 text-cyber'
                            : 'bg-obsidian-800 text-slate-600'
                        }`}
                      >
                        {st.state === 'done' ? (
                          <Check size={11} />
                        ) : st.state === 'active' ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <Circle size={7} />
                        )}
                      </span>
                      <span className={st.state === 'pending' ? 'text-slate-500' : 'text-slate-200'}>
                        {st.label}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] uppercase text-slate-500">{st.state}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* High-priority findings snapshot */}
        <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel flex flex-col">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <h2 className="text-sm font-semibold text-white">Priority Findings</h2>
            <span className="text-xs font-mono text-slate-400">{activeReviewFindings.length} active</span>
          </div>

          <div className="mt-3 flex-1 space-y-2.5">
            {activeReviewFindings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <AlertTriangle size={20} className="text-slate-600" />
                <p className="mt-2 text-xs text-slate-400">No active findings in latest review.</p>
              </div>
            ) : (
              activeReviewFindings.slice(0, 4).map((f) => (
                <button
                  key={f.id}
                  onClick={() => navigate('/dashboard/findings')}
                  className="w-full rounded-lg border border-border-subtle bg-obsidian-900/70 p-3 text-left hover:border-border-strong transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityBadge severity={f.severity} />
                    <span className="font-mono text-[11px] text-slate-500 truncate">
                      {f.file}:{f.line}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-slate-200 line-clamp-1">{f.title}</p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Reviews Table */}
      <div className="rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
          <h2 className="text-sm font-semibold text-white">Recent Code Reviews</h2>
          <button
            onClick={() => navigate('/dashboard/reviews')}
            className="text-xs font-medium text-cyber hover:underline"
          >
            View all reviews
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-obsidian-900/80 text-[11px] uppercase tracking-wider text-slate-400 border-b border-border-subtle">
              <tr>
                <th className="px-5 py-3 font-semibold">Review</th>
                <th className="px-4 py-3 font-semibold">Project</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Changeset</th>
                <th className="px-4 py-3 font-semibold text-right">Active Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {(!summary?.recentReviews || summary.recentReviews.length === 0) ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    No reviews submitted yet.
                  </td>
                </tr>
              ) : (
                summary.recentReviews.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => navigate('/dashboard/reviews')}
                    className="cursor-pointer hover:bg-obsidian-800/60 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium text-slate-200">
                      <span className="font-mono text-slate-500 mr-2">#{r.id}</span>
                      {r.title}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{r.projectName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">
                      {r.filesChanged}f · <span className="text-emerald-400">+{r.linesAdded}</span>{' '}
                      <span className="text-red-400">-{r.linesRemoved}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-200 tabular-nums">
                      {r.activeFindings}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
