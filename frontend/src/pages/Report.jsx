import { useState, useEffect, useCallback } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Download, FileJson, FileSpreadsheet, Printer, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react'
import Button from '../components/Button'
import ProgressRing from '../components/ProgressRing'
import SeverityBadge, { StatusBadge } from '../components/SeverityBadge'
import { getReviewsByProject } from '../services/api/reviews'
import { getFindingsByReview, getFindingsSummary } from '../services/api/findings'

export default function Report() {
  const { activeProject } = useOutletContext()

  const [reviews, setReviews] = useState([])
  const [selectedReviewId, setSelectedReviewId] = useState('')
  const [review, setReview] = useState(null)
  const [findings, setFindings] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReviewDetails = useCallback(async (rev) => {
    if (!rev) {
      setReview(null)
      setFindings([])
      setSummary(null)
      return
    }
    setReview(rev)
    if (rev.status === 'COMPLETED') {
      const [f, s] = await Promise.all([
        getFindingsByReview(rev.id),
        getFindingsSummary(rev.id),
      ])
      setFindings(f || [])
      setSummary(s || null)
    } else {
      setFindings([])
      setSummary(null)
    }
  }, [])

  useEffect(() => {
    if (!activeProject?.id) {
      setLoading(false)
      return
    }
    let cancelled = false
    async function init() {
      setLoading(true)
      setError('')
      try {
        const list = await getReviewsByProject(activeProject.id)
        if (cancelled) return
        const sorted = Array.isArray(list) ? [...list].sort((a, b) => b.id - a.id) : []
        setReviews(sorted)
        if (sorted.length > 0) {
          setSelectedReviewId(String(sorted[0].id))
          await loadReviewDetails(sorted[0])
        } else {
          setSelectedReviewId('')
          await loadReviewDetails(null)
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load report data.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => { cancelled = true }
  }, [activeProject?.id, loadReviewDetails])

  const handleSelectReview = async (id) => {
    setSelectedReviewId(id)
    const rev = reviews.find((r) => String(r.id) === String(id))
    if (rev) {
      setLoading(true)
      try {
        await loadReviewDetails(rev)
      } catch (err) {
        setError(err.message || 'Failed to load review details.')
      } finally {
        setLoading(false)
      }
    }
  }

  const activeFindings = findings.filter((f) => !f.ignored)
  const criticalCount = summary?.critical ?? activeFindings.filter((f) => f.severity?.toLowerCase() === 'critical').length
  const highCount = summary?.high ?? activeFindings.filter((f) => f.severity?.toLowerCase() === 'high').length
  const mediumCount = summary?.medium ?? activeFindings.filter((f) => f.severity?.toLowerCase() === 'medium').length
  const lowCount = summary?.low ?? activeFindings.filter((f) => f.severity?.toLowerCase() === 'low').length
  const ignoredCount = summary?.ignored ?? findings.filter((f) => f.ignored).length
  const totalActive = summary?.total ?? activeFindings.length

  const riskScore = Math.min(100, Math.round(criticalCount * 30 + highCount * 15 + mediumCount * 5 + lowCount * 2))

  const handleExportJson = () => {
    if (!review) return
    const payload = {
      generatedAt: new Date().toISOString(),
      project: { id: activeProject.id, name: activeProject.name, repositoryUrl: activeProject.repositoryUrl },
      review: { id: review.id, title: review.title, status: review.status, filesChanged: review.filesChanged, linesAdded: review.linesAdded, linesRemoved: review.linesRemoved },
      summary: { totalActive, criticalCount, highCount, mediumCount, lowCount, ignoredCount, riskScore },
      findings: findings.map((f) => ({
        id: f.id, title: f.title, severity: f.severity, category: f.category,
        file: f.file, line: f.line, ignored: f.ignored, ignoredReason: f.ignoredReason,
        description: f.description, suggestion: f.suggestion,
      })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `thirdeye-report-review-${review.id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExportCsv = () => {
    if (!review) return
    const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const header = ['ID', 'Severity', 'Title', 'Category', 'File', 'Line', 'Status', 'Suppressed Reason']
    const rows = findings.map((f) => [
      f.id, f.severity, f.title, f.category, f.file, f.line,
      f.ignored ? 'Suppressed' : 'Active', f.ignoredReason || '',
    ])
    const csv = [header, ...rows].map((r) => r.map(escape).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `thirdeye-findings-review-${review.id}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 size={24} className="animate-spin text-cyber" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
        {error}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Security Reports</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Stored vulnerability analytics and exportable audit reports for{' '}
            <span className="text-slate-200 font-medium">{activeProject?.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2" data-print-hide>
          {reviews.length > 0 && (
            <select
              aria-label="Select review"
              value={selectedReviewId}
              onChange={(e) => handleSelectReview(e.target.value)}
              className="rounded-lg border border-border bg-obsidian-850 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyber"
            >
              {reviews.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  #{r.id} · {r.title}
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" size="sm" icon={FileJson} onClick={handleExportJson} disabled={!review || review.status !== 'COMPLETED'}>
            JSON
          </Button>
          <Button variant="outline" size="sm" icon={FileSpreadsheet} onClick={handleExportCsv} disabled={!review || review.status !== 'COMPLETED'}>
            CSV
          </Button>
          <Button variant="primary" size="sm" icon={Printer} onClick={() => window.print()} disabled={!review || review.status !== 'COMPLETED'}>
            Print / PDF
          </Button>
        </div>
      </div>

      {!review ? (
        <div className="rounded-xl border border-dashed border-border bg-obsidian-850 p-12 text-center text-xs text-slate-400">
          No code reviews found for <strong className="text-white">{activeProject?.name}</strong>. Submit a code diff first.
        </div>
      ) : review.status !== 'COMPLETED' ? (
        <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-6 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-semibold text-white">
            <AlertTriangle size={16} className="text-amber-400" />
            <span>Report Pending Analysis</span>
          </div>
          <p className="mt-2 text-slate-400">
            Review #{review.id} ({review.title}) is currently <strong className="text-slate-200">{review.status}</strong>.
            Refresh once analysis completes.
          </p>
        </div>
      ) : (
        <>
          {/* Hero summary */}
          <div className="print-reset rounded-xl border border-border-subtle bg-obsidian-850 p-6 shadow-panel">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex flex-wrap items-center gap-6">
                <ProgressRing
                  progress={riskScore}
                  size={100}
                  label={riskScore}
                  sub="risk index"
                  tone={criticalCount > 0 ? 'critical' : highCount > 0 ? 'high' : 'success'}
                />
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={criticalCount > 0 ? 'OPEN' : 'COMPLETED'} />
                    <span className="font-mono text-xs text-slate-400">Review #{review.id}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-white">
                    {criticalCount > 0
                      ? `${criticalCount} critical finding${criticalCount > 1 ? 's' : ''} require remediation`
                      : totalActive > 0
                      ? `${totalActive} active finding${totalActive > 1 ? 's' : ''} identified`
                      : 'No active vulnerabilities detected'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Weighted severity index (Critical ×30, High ×15, Medium ×5, Low ×2, capped at 100).
                    {ignoredCount > 0 && ` ${ignoredCount} suppressed finding${ignoredCount > 1 ? 's' : ''} excluded.`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t sm:border-t-0 sm:border-l border-border-subtle pt-4 sm:pt-0 sm:pl-6 text-center">
                <div>
                  <p className="text-[11px] text-slate-500">Files</p>
                  <p className="mt-1 font-mono text-base font-semibold text-white">{review.filesChanged}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Added</p>
                  <p className="mt-1 font-mono text-base font-semibold text-emerald-400">+{review.linesAdded}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Removed</p>
                  <p className="mt-1 font-mono text-base font-semibold text-red-400">-{review.linesRemoved}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Severity breakdown bar chart */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {[
              { label: 'Critical', count: criticalCount, cls: 'text-red-400' },
              { label: 'High', count: highCount, cls: 'text-orange-400' },
              { label: 'Medium', count: mediumCount, cls: 'text-yellow-400' },
              { label: 'Low', count: lowCount, cls: 'text-sky-400' },
              { label: 'Suppressed', count: ignoredCount, cls: 'text-slate-400' },
            ].map((item) => (
              <div key={item.label} className="print-reset rounded-xl border border-border-subtle bg-obsidian-850 p-4">
                <p className="text-xs text-slate-400">{item.label}</p>
                <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${item.cls}`}>{item.count}</p>
              </div>
            ))}
          </div>

          {/* Active Findings Table */}
          <div className="print-reset rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">Active Findings ({activeFindings.length})</h3>
              <span className="text-xs text-slate-500">Excluded suppressed items: {ignoredCount}</span>
            </div>
            {activeFindings.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-emerald-400">
                <ShieldCheck size={16} /> All clear — no active findings in this review.
              </div>
            ) : (
              <div className="divide-y divide-border-subtle">
                {activeFindings.map((f) => (
                  <div key={f.id} className="px-5 py-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <SeverityBadge severity={f.severity} />
                        <span className="text-sm font-medium text-white">{f.title}</span>
                      </div>
                      <span className="font-mono text-xs text-slate-400">
                        {f.file || '—'}{f.line > 0 ? `:${f.line}` : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{f.description}</p>
                    {f.suggestion && (
                      <p className="text-xs text-cyber/90">Remediation: {f.suggestion}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
