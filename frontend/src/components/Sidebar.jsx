import { NavLink } from 'react-router-dom'
import {
  Eye,
  LayoutDashboard,
  FolderGit2,
  GitPullRequest,
  ShieldAlert,
  FileBarChart2,
  FlaskConical,
  Bot,
  Bell,
  UserCircle,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  X,
} from 'lucide-react'

const navGroups = [
  {
    heading: 'PLATFORM',
    items: [
      { to: '/dashboard/overview', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/dashboard/projects', label: 'Projects', icon: FolderGit2 },
      { to: '/dashboard/reviews', label: 'Code Reviews', icon: GitPullRequest },
      { to: '/dashboard/findings', label: 'Findings', icon: ShieldAlert },
    ],
  },
  {
    heading: 'ASSURANCE',
    items: [
      { to: '/dashboard/report', label: 'Reports', icon: FileBarChart2 },
      { to: '/dashboard/tests', label: 'Generated Tests', icon: FlaskConical },
      { to: '/dashboard/bob', label: 'IBM Bob MCP', icon: Bot },
    ],
  },
  {
    heading: 'WORKSPACE',
    items: [
      { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, showBadge: true },
      { to: '/dashboard/profile', label: 'Profile', icon: UserCircle },
      { to: '/dashboard/settings', label: 'Settings', icon: Settings },
    ],
  },
]

export default function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile, unreadCount = 0 }) {
  const renderNav = (isMobile = false) => (
    <div className="flex h-full flex-col bg-obsidian-900 text-slate-200 border-r border-border-subtle">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-border-subtle px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyber/15 border border-cyber/30 text-cyber">
            <Eye size={17} strokeWidth={2.2} />
          </div>
          {(!collapsed || isMobile) && (
            <div className="flex flex-col leading-none">
              <span className="text-sm font-semibold tracking-tight text-white whitespace-nowrap">
                ThirdEye AI
              </span>
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-widest text-slate-500">
                Security Suite
              </span>
            </div>
          )}
        </div>
        {isMobile && (
          <button
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.heading}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.heading}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, showBadge }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={isMobile ? onCloseMobile : undefined}
                  title={collapsed && !isMobile ? label : undefined}
                  className={({ isActive }) =>
                    `group flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                      isActive
                        ? 'bg-cyber/10 text-cyber font-medium border border-cyber/20'
                        : 'text-slate-400 hover:bg-obsidian-800/80 hover:text-slate-100 border border-transparent'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon size={16} strokeWidth={1.9} className="shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
                  </span>
                  {showBadge && unreadCount > 0 && (!collapsed || isMobile) && (
                    <span className="ml-2 rounded-full bg-cyber/20 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-cyber">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse toggle (desktop) */}
      {!isMobile && (
        <div className="border-t border-border-subtle p-2.5">
          <button
            onClick={onToggle}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 hover:bg-obsidian-800 hover:text-slate-200 transition-colors"
          >
            {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
            {!collapsed && <span>Collapse sidebar</span>}
          </button>
        </div>
      )}
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        data-sidebar
        className={`hidden md:flex shrink-0 flex-col transition-all duration-200 ease-out ${
          collapsed ? 'w-[64px]' : 'w-60'
        }`}
      >
        {renderNav(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCloseMobile} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full shadow-elevated">
            {renderNav(true)}
          </div>
        </div>
      )}
    </>
  )
}
