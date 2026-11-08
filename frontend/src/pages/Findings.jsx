import { useState, useMemo, useEffect } from 'react'
import { ChevronDown, Lightbulb, EyeOff, RotateCcw } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import SeverityBadge from '../components/SeverityBadge'
import { getReviewsByProject } from '../services/api/reviews'
import { getFindingsByReview, ignoreFinding, unignoreFinding } from '../services/api/findings'

const severityOrder = ['critical', 'high', 'medium', 'low']
const categories = ['All', 'Security', 'Bugs', 'Quality', 'Coverage']

const severityBorder = {
    critical: 'border-l-coral',
    high: 'border-l-terracotta',
    medium: 'border-l-sand-line',
    low: 'border-l-sand-line',
}

export default function Findings() {
    const { activeProject } = useOutletContext()
    const [reviews, setReviews] = useState([])
    const [selectedReviewId, setSelectedReviewId] = useState('')
    const [findings, setFindings] = useState([])
    const [statusFilter, setStatusFilter] = useState('active') // 'active' | 'ignored' | 'all'
    const [severityFilter, setSeverityFilter] = useState('all')
    const [category, setCategory] = useState('All')
    const [expanded, setExpanded] = useState(null)
    const [loading, setLoading] = useState(false)
    const [actionLoading, setActionLoading] = useState(null)
    const [actionNotice, setActionNotice] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        if (!activeProject?.id) return

        const loadReviews = async () => {
            try {
                setLoading(true)
                setError('')
                setFindings([])
                setSelectedReviewId('')

                const data = await getReviewsByProject(activeProject.id)
                setReviews(data)

                if (data.length > 0) {
                    setSelectedReviewId(String(data[0].id))
                }
            } catch (err) {
                setError(err.message || 'Failed to load reviews')
            } finally {
                setLoading(false)
            }
        }

        loadReviews()
    }, [activeProject?.id])

    useEffect(() => {
        if (!selectedReviewId) {
            setFindings([])
            return
        }

        const loadFindings = async () => {
            try {
                setLoading(true)
                setError('')

                const data = await getFindingsByReview(selectedReviewId)
                setFindings(data)
                setExpanded(data.length > 0 ? data[0].id : null)
            } catch (err) {
                setError(err.message || 'Failed to load findings')
                setFindings([])
            } finally {
                setLoading(false)
            }
        }

        loadFindings()
    }, [selectedReviewId])

    const handleIgnore = async (findingId) => {
        try {
            setActionLoading(findingId)
            setError('')
            const updated = await ignoreFinding(selectedReviewId, findingId, 'Suppressed by user')
            setFindings((prev) =>
                prev.map((f) =>
                    f.id === findingId
                        ? { ...f, ignored: true, ignoredReason: updated.ignoredReason, ignoredAt: updated.ignoredAt }
                        : f
                )
            )
            setActionNotice('Finding ignored. It is now excluded from active statistics.')
            setTimeout(() => setActionNotice(''), 3500)
        } catch (err) {
            setError(err.message || 'Failed to ignore finding')
        } finally {
            setActionLoading(null)
        }
    }

    const handleUnignore = async (findingId) => {
        try {
            setActionLoading(findingId)
            setError('')
            await unignoreFinding(selectedReviewId, findingId)
            setFindings((prev) =>
                prev.map((f) =>
                    f.id === findingId
                        ? { ...f, ignored: false, ignoredReason: null, ignoredAt: null }
                        : f
                )
            )
            setActionNotice('Finding restored to active issues.')
            setTimeout(() => setActionNotice(''), 3500)
        } catch (err) {
            setError(err.message || 'Failed to restore finding')
        } finally {
            setActionLoading(null)
        }
    }

    const activeFindings = useMemo(() => findings.filter((f) => !f.ignored), [findings])
    const ignoredFindings = useMemo(() => findings.filter((f) => f.ignored), [findings])

    const severityCounts = useMemo(
        () =>
            activeFindings.reduce(
                (counts, finding) => {
                    const severity = finding.severity?.toLowerCase()
                    counts[severity] = (counts[severity] || 0) + 1
                    return counts
                },
                {}
            ),
        [activeFindings]
    )

    const filtered = useMemo(
        () =>
            findings.filter((f) => {
                if (statusFilter === 'active' && f.ignored) return false
                if (statusFilter === 'ignored' && !f.ignored) return false
                if (severityFilter !== 'all' && f.severity?.toLowerCase() !== severityFilter) return false
                if (category !== 'All' && f.category?.toLowerCase() !== category.toLowerCase()) return false
                return true
            }),
        [findings, statusFilter, severityFilter, category]
    )

    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-6">
            <div>
                <h1 className="font-serif text-2xl font-semibold text-plum">
                    Findings
                </h1>
                <p className="mt-1 text-sm text-plum/60">
                    {activeFindings.length} open issues across the changeset
                    {ignoredFindings.length > 0 && ` (${ignoredFindings.length} ignored)`}
                </p>
            </div>

            {reviews.length > 0 && (
                <div>
                    <label className="mb-2 block text-sm font-medium text-plum">
                        Select review
                    </label>
                    <select
                        value={selectedReviewId}
                        onChange={(e) => setSelectedReviewId(e.target.value)}
                        className="w-full rounded-xl border border-sand-line bg-ivory-card px-4 py-3 text-sm text-plum focus:outline-none"
                    >
                        {reviews.map((review) => (
                            <option key={review.id} value={String(review.id)}>
                                {review.title}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* Status tabs: Active vs Ignored vs All */}
            <div className="flex items-center gap-2 border-b border-sand-line pb-3">
                <button
                    type="button"
                    onClick={() => setStatusFilter('active')}
                    className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                        statusFilter === 'active'
                            ? 'bg-plum text-ivory-100'
                            : 'text-plum/70 hover:bg-sand-line/30 hover:text-plum'
                    }`}
                >
                    Active ({activeFindings.length})
                </button>
                <button
                    type="button"
                    onClick={() => setStatusFilter('ignored')}
                    className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                        statusFilter === 'ignored'
                            ? 'bg-plum text-ivory-100'
                            : 'text-plum/70 hover:bg-sand-line/30 hover:text-plum'
                    }`}
                >
                    Ignored ({ignoredFindings.length})
                </button>
                <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                        statusFilter === 'all'
                            ? 'bg-plum text-ivory-100'
                            : 'text-plum/70 hover:bg-sand-line/30 hover:text-plum'
                    }`}
                >
                    All ({findings.length})
                </button>
            </div>

            {actionNotice && (
                <div className="rounded-lg bg-sand-line/40 px-4 py-2 text-xs font-medium text-plum">
                    {actionNotice}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
                <button
                    onClick={() => setSeverityFilter('all')}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                        severityFilter === 'all'
                            ? 'border-plum bg-plum text-ivory-100'
                            : 'border-sand-line bg-ivory-card text-plum/60 hover:text-plum'
                    }`}
                >
                    All ({statusFilter === 'ignored' ? ignoredFindings.length : statusFilter === 'all' ? findings.length : activeFindings.length})
                </button>

                {severityOrder.map((sev) => (
                    <button
                        key={sev}
                        onClick={() => setSeverityFilter(sev)}
                        className={`rounded-full border px-3.5 py-1.5 text-sm font-medium capitalize transition-colors ${
                            severityFilter === sev
                                ? 'border-plum bg-plum text-ivory-100'
                                : 'border-sand-line bg-ivory-card text-plum/60 hover:text-plum'
                        }`}
                    >
                        {sev} ({severityCounts[sev] || 0})
                    </button>
                ))}

                <div className="ml-auto">
                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="rounded-full border border-sand-line bg-ivory-card px-3.5 py-1.5 text-sm font-medium text-plum focus:outline-none"
                    >
                        {categories.map((c) => (
                            <option key={c} value={c}>
                                {c} category
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {loading && (
                <p className="py-6 text-center text-sm text-plum/60">
                    Loading findings...
                </p>
            )}

            {error && (
                <p className="rounded-lg bg-coral/10 p-4 text-sm text-coral">
                    {error}
                </p>
            )}

            {!loading && !error && reviews.length === 0 && (
                <div className="rounded-xl2 border border-dashed border-sand-line bg-ivory-card px-5 py-10 text-center text-sm text-plum/50">
                    No reviews found for this project. Submit a code review first.
                </div>
            )}

            {!loading && !error && reviews.length > 0 && (
                <div className="flex flex-col gap-3">
                    {filtered.map((f) => {
                        const isOpen = expanded === f.id
                        const severity = f.severity?.toLowerCase()

                        return (
                            <div
                                key={f.id}
                                className={`overflow-hidden rounded-xl2 border border-l-4 shadow-soft transition-opacity ${
                                    f.ignored
                                        ? 'border-sand-line border-l-sand-line/60 bg-ivory-card/60 opacity-80'
                                        : severityBorder[severity] || 'border-sand-line border-l-sand-line bg-ivory-card'
                                }`}
                            >
                                <button
                                    onClick={() => setExpanded(isOpen ? null : f.id)}
                                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                                >
                                    <div className="flex min-w-0 items-center gap-3.5">
                                        <SeverityBadge severity={severity} />
                                        {f.ignored && (
                                            <span className="inline-flex items-center gap-1 rounded-md bg-sand-line/70 px-2 py-0.5 text-xs font-semibold text-plum/70">
                                                <EyeOff size={12} /> Ignored
                                            </span>
                                        )}
                                        <div className="min-w-0">
                                            <p className={`truncate text-sm font-medium ${f.ignored ? 'line-through text-plum/60' : 'text-plum'}`}>
                                                {f.title}
                                            </p>
                                            <p className="truncate font-mono text-xs text-plum/50">
                                                {f.file}:{f.line} · {f.category}
                                            </p>
                                        </div>
                                    </div>

                                    <ChevronDown
                                        size={16}
                                        className={`shrink-0 text-plum/40 transition-transform ${
                                            isOpen ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>

                                {isOpen && (
                                    <div className="border-t border-sand-line px-5 py-4">
                                        {f.ignored && (
                                            <div className="mb-3 flex items-center justify-between rounded-lg border border-sand-line/80 bg-sand-line/30 px-3.5 py-2 text-xs text-plum/80">
                                                <div>
                                                    <span className="font-semibold text-plum">Suppressed finding:</span> {f.ignoredReason || 'Ignored by user'}
                                                </div>
                                                {f.ignoredAt && (
                                                    <span className="text-[11px] text-plum/50">
                                                        {new Date(f.ignoredAt).toLocaleDateString()}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <p className="text-sm leading-relaxed text-plum/75">
                                            {f.description}
                                        </p>

                                        <div className="mt-3 flex items-start gap-2 rounded-lg bg-plum-50 px-3.5 py-3">
                                            <Lightbulb
                                                size={15}
                                                className="mt-0.5 shrink-0 text-plum/60"
                                            />
                                            <p className="text-sm leading-relaxed text-plum/80">
                                                {f.suggestion}
                                            </p>
                                        </div>

                                        <div className="mt-4 flex items-center justify-between border-t border-sand-line/60 pt-3">
                                            <span className="font-mono text-xs text-plum/40">
                                                Rule: {f.category} · Finding #{f.id}
                                            </span>
                                            {f.ignored ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleUnignore(f.id)}
                                                    disabled={actionLoading === f.id}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-sand-line bg-ivory-card px-3 py-1.5 text-xs font-medium text-plum shadow-soft hover:bg-ivory-200 transition-colors"
                                                >
                                                    <RotateCcw size={13} /> {actionLoading === f.id ? 'Restoring...' : 'Restore finding'}
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleIgnore(f.id)}
                                                    disabled={actionLoading === f.id}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-coral/30 bg-coral/10 px-3 py-1.5 text-xs font-medium text-coral hover:bg-coral/20 transition-colors"
                                                >
                                                    <EyeOff size={13} /> {actionLoading === f.id ? 'Ignoring...' : 'Ignore finding'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}

                    {filtered.length === 0 && (
                        <div className="rounded-xl2 border border-dashed border-sand-line bg-ivory-card px-5 py-10 text-center text-sm text-plum/50">
                            {statusFilter === 'ignored'
                                ? 'No ignored findings for this review.'
                                : 'No findings match these filters.'}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
