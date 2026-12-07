import { useState, useEffect, useMemo, useCallback } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Search,
  EyeOff,
  RotateCcw,
  ArrowUpDown,
  X,
  FileCode2,
  Lightbulb,
  Loader2,
  ShieldAlert,
} from 'lucide-react'
import SeverityBadge, { StatusBadge } from '../components/SeverityBadge'
import Button from '../components/Button'
import { getAllFindings, ignoreFinding, unignoreFinding } from '../services/api/findings'

const SEVERITY_RANK = { critical: 4, high: 3, medium: 2, low: 1 }

export default function Findings() {
  const { projects = [] } = useOutletContext()

  const [findings, setFindings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('active') // 'active' | 'ignored' | 'all'
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Sort
  const [sortBy, setSortBy] = useState('severity') // 'severity' | 'title' | 'project' | 'date'
  const [sortDir, setSortDir] = useState('desc')

  // Selected finding for detail drawer
  const [selected, setSelected] = useState(null)
  const [ignoreReason, setIgnoreReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  const loadFindings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await getAllFindings()
      setFindings(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message || 'Failed to load findings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadFindings()
  }, [loadFindings])

  const categories = useMemo(() => {
    const set = new Set(findings.map((f) => f.category).filter(Boolean))
    return ['all', ...Array.from(set)]
  }, [findings])

  const counts = useMemo(() => {
    const active = findings.filter((f) => !f.ignored)
    return {
      total: findings.length,
      active: active.length,
      ignored: findings.length - active.length,
      critical: active.filter((f) => f.severity?.toLowerCase() === 'critical').length,
      high: active.filter((f) => f.severity?.toLowerCase() === 'high').length,
    }
  }, [findings])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = findings.filter((f) => {
      if (statusFilter === 'active' && f.ignored) return false
      if (statusFilter === 'ignored' && !f.ignored) return false
      if (projectFilter !== 'all' && String(f.projectId) !== projectFilter) return false
      if (severityFilter !== 'all' && f.severity?.toLowerCase() !== severityFilter) return false
      if (categoryFilter !== 'all' && f.category?.toLowerCase() !== categoryFilter.toLowerCase()) return false
      if (q) {
        const hay = `${f.title} ${f.file} ${f.category} ${f.projectName} ${f.reviewTitle}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    list.sort((a, b) => {
      let cmp = 0
      if (sortBy === 'severity') {
        cmp = (SEVERITY_RANK[a.severity?.toLowerCase()] || 0) - (SEVERITY_RANK[b.severity?.toLowerCase()] || 0)
      } else if (sortBy === 'title') {
        cmp = (a.title || '').localeCompare(b.title || '')
      } else if (sortBy === 'project') {
        cmp = (a.projectName || '').localeCompare(b.projectName || '')
      } else {
        cmp = (a.id || 0) - (b.id || 0)
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return list
  }, [findings, statusFilter, projectFilter, severityFilter, categoryFilter, search, sortBy, sortDir])

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
  }

  const handleIgnore = async (finding) => {
    if (!finding?.reviewId) return
    setActionLoading(true)
    setError('')
    try {
      const updated = await ignoreFinding(
        finding.reviewId,
        finding.id,
        ignoreReason.trim() || 'Suppressed by user'
      )
      setFindings((prev) =>
        prev.map((f) =>
          f.id === finding.id
            ? { ...f, ignored: true, ignoredReason: updated.ignoredReason, ignoredAt: updated.ignoredAt }
            : f
        )
      )
      setSelected((prev) =>
        prev?.id === finding.id
          ? { ...prev, ignored: true, ignoredReason: updated.ignoredReason, ignoredAt: updated.ignoredAt }
          : prev
      )
      setIgnoreReason('')
      setNotice('Finding suppressed and excluded from active vulnerability counts.')
      setTimeout(() => setNotice(''), 3500)
    } catch (err) {
      setError(err.message || 'Failed to suppress finding.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleRestore = async (finding) => {
    if (!finding?.reviewId) return
    setActionLoading(true)
    setError('')
    try {
      await unignoreFinding(finding.reviewId, finding.id)
      setFindings((prev) =>
        prev.map((f) =>
          f.id === finding.id ? { ...f, ignored: false, ignoredReason: null, ignoredAt: null } : f
        )
      )
      setSelected((prev) =>
        prev?.id === finding.id ? { ...prev, ignored: false, ignoredReason: null, ignoredAt: null } : prev
      )
      setNotice('Finding restored to active status.')
      setTimeout(() => setNotice(''), 3500)
    } catch (err) {
      setError(err.message || 'Failed to restore finding.')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">All Findings</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {counts.active} active · {counts.critical} critical · {counts.high} high · {counts.ignored} suppressed
          </p>
        </div>
      </div>

      {/* Filter bar (inspired by reference screenshot) */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search findings, files, projects..."
            className="w-full rounded-lg border border-border bg-obsidian-850 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyber"
          />
        </div>

        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-border bg-obsidian-850 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyber"
        >
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-border bg-obsidian-850 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyber"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border bg-obsidian-850 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyber"
        >
          <option value="active">Open / Active</option>
          <option value="ignored">Suppressed</option>
          <option value="all">All Statuses</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-border bg-obsidian-850 px-3 py-2 text-xs text-slate-200 outline-none focus:border-cyber"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === 'all' ? 'All Categories' : c}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Data-rich findings table */}
      <div className="rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-obsidian-900/90 text-[11px] uppercase tracking-wider text-slate-400 border-b border-border-subtle">
              <tr>
                <th className="px-4 py-3 font-semibold">
                  <button onClick={() => toggleSort('severity')} className="inline-flex items-center gap-1 hover:text-white">
                    Severity <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 hover:text-white">
                    Title <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button onClick={() => toggleSort('project')} className="inline-flex items-center gap-1 hover:text-white">
                    Project / Review <ArrowUpDown size={11} />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 size={20} className="mx-auto animate-spin text-cyber" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <ShieldAlert size={22} className="mx-auto text-slate-600 mb-2" />
                    No findings match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((f) => (
                  <tr
                    key={f.id}
                    onClick={() => setSelected(f)}
                    className={`cursor-pointer transition-colors hover:bg-obsidian-800/60 ${
                      selected?.id === f.id ? 'bg-cyber/[0.06]' : ''
                    } ${f.ignored ? 'opacity-65' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <SeverityBadge severity={f.severity} />
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-100 max-w-xs">
                      <span className="line-clamp-1">{f.title}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      <p className="font-medium truncate max-w-[180px]">{f.projectName}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                        #{f.reviewId} · {f.reviewTitle}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-border bg-obsidian-900 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        {f.category || 'Security'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                      {f.file || '—'}{f.line > 0 ? `:${f.line}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={f.ignored ? 'IGNORED' : 'OPEN'} />
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {f.ignored ? (
                        <button
                          onClick={() => handleRestore(f)}
                          disabled={actionLoading}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-obsidian-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyber/40 hover:text-cyber"
                        >
                          <RotateCcw size={11} /> Restore
                        </button>
                      ) : (
                        <button
                          onClick={() => handleIgnore(f)}
                          disabled={actionLoading}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-obsidian-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-500 hover:text-white"
                        >
                          <EyeOff size={11} /> Ignore
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Finding Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-obsidian-900 shadow-elevated">
            <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={selected.severity} />
                  <StatusBadge status={selected.ignored ? 'IGNORED' : 'OPEN'} />
                  <span className="font-mono text-xs text-slate-500">#{selected.id}</span>
                </div>
                <h2 className="mt-2 text-base font-semibold text-white">{selected.title}</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {selected.projectName} · Review #{selected.reviewId}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                aria-label="Close finding details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="rounded-lg border border-border-subtle bg-obsidian-850 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <FileCode2 size={14} className="text-cyber" />
                  <span>Evidence Location</span>
                </div>
                <p className="mt-1.5 font-mono text-xs text-slate-200">
                  {selected.file || 'Unknown file'}{selected.line > 0 ? ` (line ${selected.line})` : ''}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Vulnerability Description
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {selected.description || 'No description provided.'}
                </p>
              </div>

              {selected.suggestion && (
                <div className="rounded-lg border border-cyber/25 bg-cyber/[0.06] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyber">
                    <Lightbulb size={14} />
                    <span>Remediation Guidance</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200">{selected.suggestion}</p>
                </div>
              )}

              {selected.ignored ? (
                <div className="rounded-lg border border-border bg-obsidian-850 p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-300">Suppression Record</p>
                  <p className="text-xs text-slate-400">
                    Reason: <span className="text-slate-200">{selected.ignoredReason || 'Suppressed by user'}</span>
                  </p>
                  {selected.ignoredAt && (
                    <p className="text-[11px] font-mono text-slate-500">
                      Suppressed at: {new Date(selected.ignoredAt).toLocaleString()}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-obsidian-850 p-4 space-y-3">
                  <label className="block text-xs font-medium text-slate-300">
                    Suppress / Ignore Finding (optional reason)
                  </label>
                  <input
                    value={ignoreReason}
                    onChange={(e) => setIgnoreReason(e.target.value)}
                    placeholder="e.g. False positive — sanitized upstream"
                    maxLength={1000}
                    className="w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyber"
                  />
                </div>
              )}
            </div>

            <div className="border-t border-border-subtle px-6 py-4 flex items-center justify-end gap-2.5 bg-obsidian-950/60">
              {selected.ignored ? (
                <Button
                  variant="primary"
                  size="sm"
                  icon={RotateCcw}
                  disabled={actionLoading}
                  onClick={() => handleRestore(selected)}
                >
                  Restore Finding
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  icon={EyeOff}
                  disabled={actionLoading}
                  onClick={() => handleIgnore(selected)}
                >
                  Ignore Finding
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
