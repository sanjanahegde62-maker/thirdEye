import { useState, useEffect, useCallback } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  FlaskConical,
  Copy,
  Check,
  Download,
  Loader2,
  Play,
  ShieldCheck,
  Clock,
  Info,
} from 'lucide-react'
import Button from '../components/Button'
import StatCard from '../components/StatCard'
import { StatusBadge } from '../components/SeverityBadge'
import { getReviewsByProject } from '../services/api/reviews'
import { getTests, generateTests, checkTestReadiness } from '../services/api/tests'

export default function Tests() {
  const { activeProject } = useOutletContext()

  const [reviews, setReviews] = useState([])
  const [selectedReview, setSelectedReview] = useState(null)
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [checkingId, setCheckingId] = useState(null)
  const [readiness, setReadiness] = useState({})
  const [copiedId, setCopiedId] = useState(null)
  const [error, setError] = useState('')

  const loadForReview = useCallback(async (rev) => {
    setSelectedReview(rev)
    setReadiness({})
    if (!rev || rev.status !== 'COMPLETED') {
      setTests([])
      return
    }
    const t = await getTests(rev.id)
    setTests(Array.isArray(t) ? t : [])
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
          await loadForReview(sorted[0])
        } else {
          await loadForReview(null)
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load generated tests.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => { cancelled = true }
  }, [activeProject?.id, loadForReview])

  const handleGenerate = async () => {
    if (!selectedReview) return
    setGenerating(true)
    setError('')
    setReadiness({})
    try {
      const generated = await generateTests(selectedReview.id)
      setTests(Array.isArray(generated) ? generated : [])
    } catch (err) {
      setError(err.message || 'Failed to generate test scaffolds.')
    } finally {
      setGenerating(false)
    }
  }

  const handleCheckReadiness = async (test) => {
    if (!selectedReview?.id || !test?.id) return
    setCheckingId(test.id)
    setError('')
    try {
      const res = await checkTestReadiness(selectedReview.id, test.id)
      setReadiness((prev) => ({ ...prev, [test.id]: res }))
    } catch (err) {
      setError(err.message || 'Failed to check test readiness.')
    } finally {
      setCheckingId(null)
    }
  }

  const handleCopy = async (test) => {
    try {
      await navigator.clipboard.writeText(test.testCode || '')
      setCopiedId(test.id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleDownload = (test) => {
    const blob = new Blob([test.testCode || ''], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(test.name || `GeneratedTest_${test.id}`).replace(/[^a-zA-Z0-9_-]/g, '_')}.java`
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Generated Tests</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Security regression test scaffolds for <span className="text-slate-200 font-medium">{activeProject?.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {reviews.length > 0 && (
            <select
              aria-label="Select review"
              value={selectedReview?.id ? String(selectedReview.id) : ''}
              onChange={(e) => {
                const rev = reviews.find((r) => String(r.id) === e.target.value)
                if (rev) loadForReview(rev)
              }}
              className="rounded-lg border border-border bg-obsidian-850 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-cyber"
            >
              {reviews.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  #{r.id} · {r.title}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="primary"
            size="sm"
            icon={Play}
            disabled={generating || !selectedReview || selectedReview.status !== 'COMPLETED'}
            onClick={handleGenerate}
          >
            {generating ? 'Generating...' : 'Generate Tests'}
          </Button>
        </div>
      </div>

      {/* Explicit disclaimer distinguishing generated scaffolds from executed tests */}
      <div className="flex items-start gap-3 rounded-xl border border-cyber/25 bg-cyber/[0.06] px-4 py-3 text-xs text-slate-300">
        <Info size={16} className="mt-0.5 shrink-0 text-cyber" />
        <p>
          Generated tests are <strong className="text-white">unexecuted code scaffolds (NOT_RUN)</strong> derived
          from findings. ThirdEye never fabricates passing execution results — copy or download scaffolds to run
          them in your CI/CD or local test runner.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Generated Scaffolds" value={tests.length} icon={FlaskConical} accent="cyber" />
        <StatCard
          label="Execution Status"
          value={tests.length > 0 ? 'NOT_RUN' : '—'}
          sub="Awaiting local/CI run"
          icon={Clock}
        />
        <StatCard
          label="Readiness Checked"
          value={Object.keys(readiness).length}
          sub={`of ${tests.length} scaffolds`}
          icon={ShieldCheck}
          accent="success"
        />
      </div>

      {/* Test cards */}
      {!selectedReview ? (
        <div className="rounded-xl border border-dashed border-border bg-obsidian-850 p-12 text-center text-xs text-slate-400">
          No reviews found for <strong className="text-white">{activeProject?.name}</strong>.
        </div>
      ) : tests.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-obsidian-850 p-12 text-center text-xs text-slate-400">
          No generated tests for Review #{selectedReview.id} yet. Click{' '}
          <strong className="text-slate-200">Generate Tests</strong> above to create scaffolds from its findings.
        </div>
      ) : (
        <div className="space-y-4">
          {tests.map((test) => {
            const ready = readiness[test.id]
            return (
              <div key={test.id} className="rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <FlaskConical size={16} className="text-cyber shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white truncate">{test.name}</h3>
                        <StatusBadge status={test.status || 'NOT_RUN'} />
                      </div>
                      {(test.testType || test.file) && (
                        <p className="mt-0.5 text-[11px] font-mono text-slate-400">
                          {test.testType ? `Rule: ${test.testType}` : 'Scaffold'} · Target: {test.file || 'Review changeset'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCheckReadiness(test)}
                      disabled={checkingId === test.id}
                    >
                      {checkingId === test.id ? 'Checking...' : 'Check Readiness'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={copiedId === test.id ? Check : Copy}
                      onClick={() => handleCopy(test)}
                    >
                      {copiedId === test.id ? 'Copied' : 'Copy'}
                    </Button>
                    <Button variant="ghost" size="sm" icon={Download} onClick={() => handleDownload(test)}>
                      Download
                    </Button>
                  </div>
                </div>

                {ready && (
                  <div className="border-b border-border-subtle bg-obsidian-900/70 px-5 py-2.5 text-xs text-slate-300 flex flex-wrap items-center gap-4">
                    <span>
                      Readiness:{' '}
                      <strong className={ready.ready ? 'text-emerald-400' : 'text-amber-400'}>
                        {ready.ready ? 'Ready for review' : 'Needs completion'}
                      </strong>
                    </span>
                    {ready.message && <span className="text-slate-400">{ready.message}</span>}
                  </div>
                )}

                <pre className="max-h-72 overflow-auto bg-obsidian-950/75 p-4 font-mono text-xs leading-relaxed text-slate-300">
                  {test.testCode || '// No code generated'}
                </pre>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
