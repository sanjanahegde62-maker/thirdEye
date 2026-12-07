import { useState, useEffect, useCallback } from 'react'
import { useOutletContext, useNavigate } from 'react-router-dom'
import {
  GitPullRequest,
  Play,
  RefreshCw,
  ShieldAlert,
  Loader2,
  FileCode2,
  Sparkles,
} from 'lucide-react'
import Button from '../components/Button'
import { StatusBadge } from '../components/SeverityBadge'
import { createReview, getReviewsByProject, triggerAnalysis } from '../services/api/reviews'

const SAMPLE_DIFF = `diff --git a/src/main/java/com/acme/UserDao.java b/src/main/java/com/acme/UserDao.java
index 3a1b2c..8f9d0e 100644
--- a/src/main/java/com/acme/UserDao.java
+++ b/src/main/java/com/acme/UserDao.java
@@ -12,4 +12,7 @@ public class UserDao {
+    private static final String DB_PASSWORD = "hardcoded-prod-secret";
+    public User findByEmail(Connection conn, String email) throws SQLException {
+        String sql = "SELECT * FROM users WHERE email = '" + email + "'";
+        return conn.createStatement().executeQuery(sql);
+    }
 }`

export default function CodeDiff() {
  const { activeProject } = useOutletContext()
  const navigate = useNavigate()

  const [reviews, setReviews] = useState([])
  const [selectedReview, setSelectedReview] = useState(null)
  const [title, setTitle] = useState('')
  const [codeDiff, setCodeDiff] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [rerunningId, setRerunningId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadReviews = useCallback(async () => {
    if (!activeProject?.id) return
    try {
      const data = await getReviewsByProject(activeProject.id)
      const list = Array.isArray(data) ? [...data].sort((a, b) => b.id - a.id) : []
      setReviews(list)
      setSelectedReview((prev) => {
        if (prev) {
          const match = list.find((r) => r.id === prev.id)
          if (match) return match
        }
        return list[0] ?? null
      })
      setError('')
    } catch (err) {
      setError(err.message || 'Failed to load reviews.')
    } finally {
      setLoading(false)
    }
  }, [activeProject?.id])

  useEffect(() => {
    setLoading(true)
    setSelectedReview(null)
    loadReviews()
  }, [loadReviews])

  useEffect(() => {
    const hasActive = reviews.some((r) => r.status === 'PENDING' || r.status === 'ANALYZING')
    if (!hasActive) return
    const id = setInterval(loadReviews, 2500)
    return () => clearInterval(id)
  }, [reviews, loadReviews])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!activeProject?.id) return
    if (!title.trim() || !codeDiff.trim()) {
      setError('Review title and code diff are required.')
      return
    }

    setSubmitting(true)
    try {
      const lines = codeDiff.split('\n')
      const linesAdded = lines.filter((l) => l.startsWith('+') && !l.startsWith('+++')).length
      const linesRemoved = lines.filter((l) => l.startsWith('-') && !l.startsWith('---')).length
      const fileHeaders = lines.filter((l) => l.startsWith('diff --git')).length

      const created = await createReview(activeProject.id, {
        title: title.trim(),
        codeDiff,
        filesChanged: Math.max(1, fileHeaders),
        linesAdded,
        linesRemoved,
        commits: 1,
      })
      setReviews((prev) => [created, ...prev])
      setSelectedReview(created)
      setTitle('')
      setCodeDiff('')
      setSuccess(`Review #${created.id} submitted and queued for static analysis.`)
    } catch (err) {
      setError(err.message || 'Failed to submit code review.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRerun = async (reviewId) => {
    setRerunningId(reviewId)
    setError('')
    try {
      const updated = await triggerAnalysis(reviewId)
      setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      if (selectedReview?.id === updated.id) setSelectedReview(updated)
    } catch (err) {
      setError(err.message || 'Failed to trigger analysis.')
    } finally {
      setRerunningId(null)
    }
  }

  const diffLines = (selectedReview?.codeDiff || '').split('\n')

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Code Reviews</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Submit diffs for static security scanning in{' '}
            <span className="text-slate-200 font-medium">{activeProject?.name}</span>.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={Sparkles}
          onClick={() => {
            setTitle('Audit UserDao SQL query & credential handling')
            setCodeDiff(SAMPLE_DIFF)
          }}
        >
          Load Sample Diff
        </Button>
      </div>

      {/* Submit new review */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Submit New Code Diff</h2>
          <span className="text-[11px] text-slate-500">Rules: SQLI-001 · CRED-001 · EXEC-001 · DESER-001</span>
        </div>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Review title (e.g. Fix auth token validation in AuthController)"
          maxLength={255}
          required
          className="w-full rounded-lg border border-border bg-obsidian-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
        />

        <textarea
          value={codeDiff}
          onChange={(e) => setCodeDiff(e.target.value)}
          placeholder="Paste unified git diff or raw code changes here..."
          rows={7}
          required
          className="w-full resize-y rounded-lg border border-border bg-obsidian-900 px-3.5 py-3 font-mono text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-cyber"
        />

        {error && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {success}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm" icon={Play} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit & Analyze'}
          </Button>
        </div>
      </form>

      {/* Reviews list + Diff inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: reviews list */}
        <div className="lg:col-span-5 rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden flex flex-col">
          <div className="border-b border-border-subtle px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Project Reviews ({reviews.length})</span>
            {loading && <Loader2 size={14} className="animate-spin text-cyber" />}
          </div>
          <div className="divide-y divide-border-subtle max-h-[460px] overflow-y-auto">
            {reviews.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-400">
                No reviews for this project yet.
              </div>
            ) : (
              reviews.map((r) => {
                const selected = selectedReview?.id === r.id
                return (
                  <button
                    key={r.id}
                    onClick={() => setSelectedReview(r)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      selected ? 'bg-cyber/10 border-l-2 border-l-cyber' : 'hover:bg-obsidian-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-500">#{r.id}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1 text-xs font-medium text-white line-clamp-1">{r.title}</p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>
                        {r.filesChanged}f · <span className="text-emerald-400">+{r.linesAdded}</span>{' '}
                        <span className="text-red-400">-{r.linesRemoved}</span>
                      </span>
                      <span>{r.progress ?? 0}%</span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Right: selected review diff */}
        <div className="lg:col-span-7 rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden flex flex-col">
          {!selectedReview ? (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center px-6">
              <GitPullRequest size={24} className="text-slate-600" />
              <p className="mt-2 text-xs text-slate-400">Select a review to inspect its diff and actions.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileCode2 size={15} className="text-cyber shrink-0" />
                    <h3 className="text-sm font-semibold text-white truncate">{selectedReview.title}</h3>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400 font-mono">
                    Review #{selectedReview.id} · Status: {selectedReview.status} ({selectedReview.progress ?? 0}%)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={RefreshCw}
                    disabled={rerunningId === selectedReview.id}
                    onClick={() => handleRerun(selectedReview.id)}
                  >
                    Re-run
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={ShieldAlert}
                    onClick={() => navigate('/dashboard/findings')}
                  >
                    Findings
                  </Button>
                </div>
              </div>

              <div className="max-h-[420px] overflow-auto bg-obsidian-950/70 p-4 font-mono text-xs leading-relaxed">
                {diffLines.map((line, idx) => {
                  const isAdd = line.startsWith('+') && !line.startsWith('+++')
                  const isDel = line.startsWith('-') && !line.startsWith('---')
                  const isMeta = line.startsWith('diff ') || line.startsWith('@@') || line.startsWith('+++') || line.startsWith('---')
                  return (
                    <div
                      key={idx}
                      className={`flex gap-3 px-2 py-0.5 rounded-sm ${
                        isAdd
                          ? 'bg-emerald-500/10 text-emerald-300'
                          : isDel
                          ? 'bg-red-500/10 text-red-300'
                          : isMeta
                          ? 'text-cyber/80'
                          : 'text-slate-400'
                      }`}
                    >
                      <span className="w-8 shrink-0 select-none text-right text-slate-600 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
