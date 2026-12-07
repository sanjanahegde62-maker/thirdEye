import { useState, useEffect, useCallback } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Bell, CheckCheck, Check, Loader2 } from 'lucide-react'
import Button from '../components/Button'
import {
  getNotifications,
  getNotificationSummary,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/api/notifications'

const EVENT_LABELS = {
  REVIEW_COMPLETED: 'Review Completed',
  NEW_FINDINGS: 'New Findings',
  TESTS_GENERATED: 'Tests Generated',
  GENERAL: 'System Notice',
}

export default function Notifications() {
  const { setUnreadCount } = useOutletContext()

  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('all') // 'all' | 'unread'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [list, summary] = await Promise.all([
        getNotifications(),
        getNotificationSummary(),
      ])
      setItems(Array.isArray(list) ? list : [])
      setUnreadCount?.(summary?.unread ?? 0)
    } catch (err) {
      setError(err.message || 'Failed to load notifications.')
    } finally {
      setLoading(false)
    }
  }, [setUnreadCount])

  useEffect(() => {
    load()
  }, [load])

  const handleMarkRead = async (id) => {
    try {
      const updated = await markNotificationRead(id)
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)))
      setUnreadCount?.((c) => Math.max(0, c - 1))
    } catch (err) {
      setError(err.message || 'Failed to mark notification as read.')
    }
  }

  const handleMarkAll = async () => {
    try {
      const summary = await markAllNotificationsRead()
      setItems((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount?.(summary?.unread ?? 0)
    } catch (err) {
      setError(err.message || 'Failed to mark all notifications as read.')
    }
  }

  const visible = filter === 'unread' ? items.filter((i) => !i.read) : items
  const unread = items.filter((i) => !i.read).length

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Notifications</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Security alerts and analysis events for your account ({unread} unread).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-obsidian-850 p-0.5 text-xs">
            <button
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                filter === 'all' ? 'bg-obsidian-750 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              All ({items.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                filter === 'unread' ? 'bg-obsidian-750 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Unread ({unread})
            </button>
          </div>
          {unread > 0 && (
            <Button variant="outline" size="sm" icon={CheckCheck} onClick={handleMarkAll}>
              Mark all read
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={20} className="animate-spin text-cyber" />
          </div>
        ) : visible.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-400">
            <Bell size={22} className="mx-auto text-slate-600 mb-2" />
            {filter === 'unread' ? 'No unread notifications.' : 'No notifications recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {visible.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 px-5 py-4 ${
                  !n.read ? 'bg-cyber/[0.04]' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.read ? 'bg-slate-700' : 'bg-cyber'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-white">{n.title}</span>
                      <span className="rounded border border-border bg-obsidian-900 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                        {EVENT_LABELS[n.eventType] || n.eventType || 'Notice'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{n.message}</p>
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                      {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                </div>

                {!n.read && (
                  <button
                    onClick={() => handleMarkRead(n.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-obsidian-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyber/40 hover:text-cyber"
                  >
                    <Check size={12} /> Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
