const severityStyles = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
}

const severityDot = {
  critical: 'bg-red-400',
  high: 'bg-orange-400',
  medium: 'bg-yellow-400',
  low: 'bg-sky-400',
}

export default function SeverityBadge({ severity = 'low', showDot = false }) {
  const key = (severity || 'low').toLowerCase()
  const label = key.charAt(0).toUpperCase() + key.slice(1)

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${
        severityStyles[key] || severityStyles.low
      }`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${severityDot[key] || severityDot.low}`} />}
      {label}
    </span>
  )
}

export function StatusBadge({ status = 'OPEN' }) {
  const key = (status || 'OPEN').toUpperCase()
  const map = {
    OPEN: { cls: 'bg-red-500/15 text-red-300 border-red-500/30', label: 'Open' },
    ACTIVE: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', label: 'Active' },
    IGNORED: { cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30', label: 'Ignored' },
    SUPPRESSED: { cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30', label: 'Suppressed' },
    COMPLETED: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', label: 'Completed' },
    ANALYZING: { cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30', label: 'Analyzing' },
    PENDING: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30', label: 'Pending' },
    FAILED: { cls: 'bg-red-500/15 text-red-300 border-red-500/30', label: 'Failed' },
    NOT_RUN: { cls: 'bg-slate-500/15 text-slate-400 border-slate-500/30', label: 'Not Run' },
  }
  const meta = map[key] || { cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30', label: status }

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.cls}`}>
      {meta.label}
    </span>
  )
}
