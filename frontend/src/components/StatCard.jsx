export default function StatCard({ label, value, sub, icon: Icon, accent = 'default', children }) {
  const accentText = {
    default: 'text-slate-100',
    critical: 'text-red-400',
    high: 'text-orange-400',
    success: 'text-emerald-400',
    cyber: 'text-cyber',
  }[accent] || 'text-slate-100'

  return (
    <div className="flex flex-col justify-between rounded-xl border border-border-subtle bg-obsidian-850 p-4 shadow-panel">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        {Icon && (
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-obsidian-800 text-slate-400">
            <Icon size={14} strokeWidth={2} />
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className={`text-2xl font-semibold tracking-tight tabular-nums ${accentText}`}>
          {value}
        </span>
        {sub && <span className="text-xs text-slate-500">{sub}</span>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}
