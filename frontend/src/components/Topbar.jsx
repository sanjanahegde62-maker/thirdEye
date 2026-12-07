import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  ChevronDown,
  GitBranch,
  Check,
  Bell,
  User,
  Settings,
  LogOut,
  Loader2,
  CheckCheck,
  Plus,
  Menu,
  ChevronRight,
  Home,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import {
  getNotifications,
  getNotificationSummary,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/api/notifications'

function initials(name) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function timeAgo(isoString) {
  if (!isoString) return ''
  const diff = Date.now() - new Date(isoString).getTime()
  const mins = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days = Math.floor(diff / 86_400_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

const ROUTE_TITLES = {
  overview: 'Dashboard',
  projects: 'Projects',
  reviews: 'Code Reviews',
  diff: 'Code Reviews',
  findings: 'All Findings',
  report: 'Reports',
  tests: 'Generated Tests',
  bob: 'IBM Bob MCP',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings',
}

export default function Topbar({
  projects = [],
  activeProject,
  setActiveProject,
  onNewProject,
  onOpenMobileNav,
  unreadCount = 0,
  onUnreadChange,
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()

  const [activeMenu, setActiveMenu] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [notifLoading, setNotifLoading] = useState(false)

  const projectRef = useRef(null)
  const notificationsRef = useRef(null)
  const profileRef = useRef(null)

  const segment = location.pathname.split('/').filter(Boolean).pop() || 'overview'
  const pageTitle = ROUTE_TITLES[segment] || 'Dashboard'

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true)
    try {
      const [list, summary] = await Promise.all([
        getNotifications(),
        getNotificationSummary(),
      ])
      setNotifications(list || [])
      onUnreadChange?.(summary?.unread ?? 0)
    } catch {
      // silent
    } finally {
      setNotifLoading(false)
    }
  }, [onUnreadChange])

  useEffect(() => {
    if (activeMenu === 'notifications') loadNotifications()
  }, [activeMenu, loadNotifications])

  useEffect(() => {
    const onDown = (e) => {
      const inside = [projectRef, notificationsRef, profileRef].some((r) =>
        r.current?.contains(e.target)
      )
      if (!inside) setActiveMenu(null)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setActiveMenu(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const handleMarkRead = async (id) => {
    try {
      const updated = await markNotificationRead(id)
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)))
      onUnreadChange?.(Math.max(0, unreadCount - 1))
    } catch {
      // ignore
    }
  }

  const handleMarkAllRead = async () => {
    try {
      const summary = await markAllNotificationsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      onUnreadChange?.(summary?.unread ?? 0)
    } catch {
      // ignore
    }
  }

  const handleLogout = async () => {
    setActiveMenu(null)
    await logout()
    navigate('/login')
  }

  const toggle = (name) => setActiveMenu((m) => (m === name ? null : name))

  return (
    <header
      data-topbar
      className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-obsidian-900/95 px-4 md:px-6"
    >
      {/* Left: mobile menu + breadcrumb + project switcher */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-obsidian-850 text-slate-300 hover:bg-obsidian-800 md:hidden"
        >
          <Menu size={16} />
        </button>

        <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-400 whitespace-nowrap shrink-0">
          <Home size={13} className="text-slate-500" />
          <span>Home</span>
          <ChevronRight size={13} className="text-slate-600" />
          <span className="font-medium text-slate-200">{pageTitle}</span>
        </div>

        {/* Project switcher */}
        <div ref={projectRef} className="relative min-w-0 lg:ml-2">
          <button
            onClick={() => toggle('project')}
            aria-label="Switch active project"
            className="flex items-center gap-2 rounded-lg border border-border bg-obsidian-850 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-border-strong hover:bg-obsidian-800 transition-colors max-w-[170px] sm:max-w-[220px]"
          >
            <GitBranch size={13} className="shrink-0 text-cyber" />
            <span className="truncate">{activeProject?.name ?? 'Select project'}</span>
            <ChevronDown
              size={13}
              className={`shrink-0 text-slate-400 transition-transform ${
                activeMenu === 'project' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {activeMenu === 'project' && (
            <div className="absolute left-0 top-full z-40 mt-2 w-72 rounded-xl border border-border bg-obsidian-850 p-1.5 shadow-elevated">
              <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Active Workspace Project
              </p>
              <div className="max-h-56 overflow-y-auto space-y-0.5">
                {projects.length === 0 ? (
                  <p className="px-2.5 py-2 text-xs text-slate-400">No projects yet</p>
                ) : (
                  projects.map((p) => {
                    const isSelected = p.id === activeProject?.id
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setActiveProject(p)
                          setActiveMenu(null)
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? 'bg-cyber/10 text-cyber font-medium'
                            : 'text-slate-300 hover:bg-obsidian-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate">{p.name}</p>
                          {p.repositoryUrl && (
                            <p className="truncate text-[11px] text-slate-500">{p.repositoryUrl}</p>
                          )}
                        </div>
                        {isSelected && <Check size={13} className="shrink-0 text-cyber" />}
                      </button>
                    )
                  })
                )}
              </div>
              <div className="mt-1 border-t border-border-subtle pt-1">
                <button
                  onClick={() => {
                    setActiveMenu(null)
                    onNewProject?.()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-cyber hover:bg-cyber/10 transition-colors"
                >
                  <Plus size={14} />
                  New project
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: notifications + user profile */}
      <div className="flex items-center gap-2">
        {/* Notifications bell */}
        <div ref={notificationsRef} className="relative">
          <button
            onClick={() => toggle('notifications')}
            aria-label="Notifications"
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-obsidian-850 text-slate-300 hover:bg-obsidian-800 hover:text-white transition-colors"
          >
            <Bell size={15} />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {activeMenu === 'notifications' && (
            <div className="absolute right-0 top-full z-40 mt-2 w-80 sm:w-96 rounded-xl border border-border bg-obsidian-850 shadow-elevated overflow-hidden">
              <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-100">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-cyber/15 px-2 py-0.5 text-[10px] font-semibold text-cyber">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1 text-[11px] font-medium text-cyber hover:underline"
                  >
                    <CheckCheck size={12} /> Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle">
                {notifLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 size={18} className="animate-spin text-slate-400" />
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      onClick={() => !n.read && handleMarkRead(n.id)}
                      className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-obsidian-800 ${
                        !n.read ? 'bg-cyber/[0.04]' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          n.read ? 'bg-transparent' : 'bg-cyber'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-200 truncate">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">{n.message}</p>
                        <p className="mt-1 text-[10px] text-slate-500">{timeAgo(n.createdAt)}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-border-subtle bg-obsidian-900/60 px-4 py-2.5 text-center">
                <button
                  onClick={() => {
                    setActiveMenu(null)
                    navigate('/dashboard/notifications')
                  }}
                  className="text-xs font-medium text-cyber hover:underline"
                >
                  View all notifications
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User profile menu */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => toggle('profile')}
            aria-label="Account menu"
            className="flex items-center gap-2 rounded-lg border border-border-subtle bg-obsidian-850 py-1 pl-1.5 pr-2.5 text-xs hover:bg-obsidian-800 transition-colors"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cyber-indigo/25 text-[11px] font-semibold text-indigo-300">
              {initials(user?.fullName || user?.email)}
            </span>
            <span className="hidden md:inline max-w-[120px] truncate font-medium text-slate-200">
              {user?.fullName || user?.email || 'Account'}
            </span>
            <ChevronDown size={13} className="text-slate-400" />
          </button>

          {activeMenu === 'profile' && (
            <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border border-border bg-obsidian-850 p-1.5 shadow-elevated">
              <div className="border-b border-border-subtle px-3 py-2">
                <p className="truncate text-xs font-semibold text-slate-100">
                  {user?.fullName || 'User'}
                </p>
                <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
              </div>
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveMenu(null)
                    navigate('/dashboard/profile')
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-obsidian-800 hover:text-white"
                >
                  <User size={14} /> Profile
                </button>
                <button
                  onClick={() => {
                    setActiveMenu(null)
                    navigate('/dashboard/settings')
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-obsidian-800 hover:text-white"
                >
                  <Settings size={14} /> Settings
                </button>
              </div>
              <div className="border-t border-border-subtle pt-1">
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                >
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
