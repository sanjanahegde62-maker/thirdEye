import { useState, useEffect, useCallback } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'
import CreateProjectModal from '../components/CreateProjectModal'
import { getProjects, createProject } from '../services/api/projects'
import { getNotificationSummary } from '../services/api/notifications'

export default function Dashboard() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [projects, setProjects] = useState([])
  const [activeProject, setActiveProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)

  // First-project onboarding form
  const [projectName, setProjectName] = useState('')
  const [repositoryUrl, setRepositoryUrl] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)

  const refreshProjects = useCallback(async (preferredId = null) => {
    const data = await getProjects()
    if (!Array.isArray(data)) throw new Error('The server returned an invalid project list.')
    setProjects(data)
    setActiveProject((prev) => {
      const targetId = preferredId ?? prev?.id
      if (targetId) {
        const match = data.find((p) => p.id === targetId)
        if (match) return match
      }
      return data[0] ?? null
    })
    return data
  }, [])

  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const data = await getProjects()
        if (!Array.isArray(data)) throw new Error('The server returned an invalid project list.')
        if (!cancelled) {
          setProjects(data)
          setActiveProject(data[0] ?? null)
        }
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Failed to load projects.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    init()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const tick = () => {
      getNotificationSummary()
        .then((s) => setUnreadCount(s?.unread ?? 0))
        .catch(() => {})
    }
    tick()
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [])

  async function handleCreateFirstProject(e) {
    e.preventDefault()
    setCreateError('')
    if (!projectName.trim()) {
      setCreateError('Enter a project name.')
      return
    }
    setCreating(true)
    try {
      const project = await createProject({
        name: projectName.trim(),
        repositoryUrl: repositoryUrl.trim() || null,
        description: null,
        status: 'ACTIVE',
      })
      setProjects((prev) => [...prev, project])
      setActiveProject(project)
    } catch (err) {
      setCreateError(err.message || 'Failed to create project.')
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-obsidian-950 text-sm text-slate-400">
        Loading workspace...
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-obsidian-950 px-6 text-center">
        <p className="text-sm text-red-400">Could not load workspace: {loadError}</p>
        <button
          className="rounded-lg bg-cyber px-4 py-2 text-xs font-semibold text-obsidian-950"
          onClick={() => window.location.reload()}
        >
          Retry
        </button>
      </div>
    )
  }

  if (projects.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-obsidian-950 px-4 py-12">
        <form
          onSubmit={handleCreateFirstProject}
          className="w-full max-w-lg rounded-xl border border-border bg-obsidian-850 p-7 shadow-elevated"
        >
          <h1 className="text-xl font-semibold text-white">Create your first project</h1>
          <p className="mt-1.5 text-xs text-slate-400">
            Projects isolate your code reviews, findings, and generated tests within your account.
          </p>

          <label className="mt-5 block text-xs font-medium text-slate-300" htmlFor="first-project-name">
            Project name <span className="text-red-400">*</span>
          </label>
          <input
            id="first-project-name"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="e.g. Core Billing Service"
            required
            maxLength={160}
            className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
          />

          <label className="mt-4 block text-xs font-medium text-slate-300" htmlFor="first-repo-url">
            Repository URL <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id="first-repo-url"
            type="url"
            value={repositoryUrl}
            onChange={(e) => setRepositoryUrl(e.target.value)}
            placeholder="https://github.com/org/repo"
            className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
          />

          {createError && (
            <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {createError}
            </p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="mt-6 w-full rounded-lg bg-cyber px-4 py-2.5 text-sm font-semibold text-obsidian-950 hover:bg-cyber-hover disabled:opacity-50"
          >
            {creating ? 'Creating project...' : 'Create project'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-obsidian-950 text-slate-100">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        unreadCount={unreadCount}
      />

      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <Topbar
          projects={projects}
          activeProject={activeProject}
          setActiveProject={setActiveProject}
          onNewProject={() => setShowCreateModal(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          unreadCount={unreadCount}
          onUnreadChange={setUnreadCount}
        />

        {showCreateModal && (
          <CreateProjectModal
            onClose={() => setShowCreateModal(false)}
            onProjectCreated={(project) => {
              setProjects((prev) => [...prev, project])
              setActiveProject(project)
              setShowCreateModal(false)
            }}
          />
        )}

        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <Outlet
            context={{
              projects,
              setProjects,
              activeProject,
              setActiveProject,
              refreshProjects,
              openNewProjectModal: () => setShowCreateModal(true),
              unreadCount,
              setUnreadCount,
            }}
          />
        </main>
      </div>
    </div>
  )
}
