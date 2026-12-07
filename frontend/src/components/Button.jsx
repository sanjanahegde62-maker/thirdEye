export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  className = '',
  children,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyber/50 disabled:cursor-not-allowed disabled:opacity-50'

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  }

  const variants = {
    primary: 'bg-cyber text-obsidian-950 hover:bg-cyber-hover font-semibold shadow-panel',
    indigo: 'bg-cyber-indigo text-white hover:bg-indigo-500 shadow-panel',
    outline: 'border border-border bg-obsidian-850 text-slate-200 hover:bg-obsidian-800 hover:border-border-strong',
    ghost: 'text-slate-300 hover:bg-obsidian-800 hover:text-white',
    danger: 'border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20',
  }

  return (
    <button
      className={`${base} ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} strokeWidth={2} className="shrink-0" />}
      {children}
    </button>
  )
}
