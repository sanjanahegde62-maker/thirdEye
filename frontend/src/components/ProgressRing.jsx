export default function ProgressRing({
  progress = 0,
  size = 96,
  stroke = 7,
  label,
  sub,
  tone = 'cyber',
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, progress))
  const offset = circumference - (clamped / 100) * circumference

  const strokeColor = {
    cyber: '#38BDF8',
    critical: '#EF4444',
    high: '#F97316',
    success: '#10B981',
  }[tone] || '#38BDF8'

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1E2738"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-semibold tabular-nums text-slate-100 leading-none">
          {label ?? `${clamped}%`}
        </span>
        {sub && <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">{sub}</span>}
      </div>
    </div>
  )
}
