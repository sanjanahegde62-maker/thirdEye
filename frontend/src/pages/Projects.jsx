import { useState } from 'react'
import { useOutletContext, useNavigate } from 'react-router-dom'
import {
  FolderGit2,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Search,
  X,
  Loader2,
} from 'lucide-react'
import Button from '../components/Button'
import { StatusBadge } from '../components/SeverityBadge'
import { updateProject, deleteProject } from '../services/api/projects'

export default function Projects() {
  const {
    projects,
    setProjects,
    activeProject,
    setActiveProject,
    openNewProjectModal,
  } = useOutletContext()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [editName, setEditName] = useState('')
  const [editRepo, setEditRepo] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editStatus, setEditStatus] = useState('ACTIVE')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [error, setError] = useState('')

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      p.name?.toLowerCase().includes(q) ||
      p.repositoryUrl?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q)
    )
  })

  const startEdit = (p) => {
    setEditing(p)
    setEditName(p.name || '')
    setEditRepo(p.repositoryUrl || '')
    setEditDesc(p.description || '')
    setEditStatus(p.status || 'ACTIVE')
    setError('')
  }

  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editing) return
    if (!editName.trim()) {
      setError('Project name cannot be blank.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const updated = await updateProject(editing.id, {
        name: editName.trim(),
        repositoryUrl: editRepo.trim(),
        description: editDesc.trim(),
        status: editStatus,
      })
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      if (activeProject?.id === updated.id) setActiveProject(updated)
      setEditing(null)
    } catch (err) {
      setError(err.message || 'Failed to update project.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (project) => {
    setDeletingId(project.id)
    setError('')
    try {
      await deleteProject(project.id)
      const remaining = projects.filter((p) => p.id !== project.id)
      setProjects(remaining)
      if (activeProject?.id === project.id) {
        setActiveProject(remaining[0] ?? null)
      }
      setConfirmDelete(null)
    } catch (err) {
      setError(err.message || 'Failed to delete project.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Projects</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Manage repositories and application scopes in your account ({projects.length} total).
          </p>
        </div>
        <Button variant="primary" size="sm" icon={Plus} onClick={openNewProjectModal}>
          New Project
        </Button>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects or repository URLs..."
            className="w-full rounded-lg border border-border bg-obsidian-850 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyber"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {/* Projects table */}
      <div className="rounded-xl border border-border-subtle bg-obsidian-850 shadow-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-obsidian-900/80 text-[11px] uppercase tracking-wider text-slate-400 border-b border-border-subtle">
              <tr>
                <th className="px-5 py-3 font-semibold">Project</th>
                <th className="px-4 py-3 font-semibold">Repository</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    No matching projects found.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isActive = activeProject?.id === p.id
                  return (
                    <tr key={p.id} className="hover:bg-obsidian-800/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <FolderGit2 size={16} className={isActive ? 'text-cyber' : 'text-slate-500'} />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">{p.name}</span>
                              {isActive && (
                                <span className="rounded bg-cyber/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyber">
                                  Active
                                </span>
                              )}
                            </div>
                            {p.description && (
                              <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-1">{p.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-400">
                        {p.repositoryUrl ? (
                          <a
                            href={p.repositoryUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:text-cyber"
                          >
                            <span className="truncate max-w-[220px]">{p.repositoryUrl}</span>
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={p.status || 'ACTIVE'} />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-400">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {!isActive && (
                            <button
                              onClick={() => {
                                setActiveProject(p)
                                navigate('/dashboard/reviews')
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-obsidian-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyber/40 hover:text-cyber"
                            >
                              <CheckCircle2 size={12} /> Select
                            </button>
                          )}
                          <button
                            onClick={() => startEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setConfirmDelete(p)}
                            aria-label={`Delete ${p.name}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setEditing(null)} />
          <form
            onSubmit={handleSaveEdit}
            className="relative z-10 w-full max-w-md rounded-xl border border-border bg-obsidian-850 p-6 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h2 className="text-sm font-semibold text-white">Edit Project</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Project Name</label>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                maxLength={160}
                className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white outline-none focus:border-cyber"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Repository URL</label>
              <input
                type="url"
                value={editRepo}
                onChange={(e) => setEditRepo(e.target.value)}
                placeholder="https://github.com/org/repo"
                className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white outline-none focus:border-cyber"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Description</label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                maxLength={1000}
                className="mt-1.5 w-full resize-none rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white outline-none focus:border-cyber"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white outline-none focus:border-cyber"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setConfirmDelete(null)} />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-border bg-obsidian-850 p-6 shadow-elevated">
            <h2 className="text-sm font-semibold text-white">Delete Project?</h2>
            <p className="mt-2 text-xs text-slate-400">
              This will permanently delete <strong className="text-white">{confirmDelete.name}</strong> along
              with all of its code reviews, findings, and generated tests.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={deletingId === confirmDelete.id}
                onClick={() => handleDelete(confirmDelete)}
              >
                {deletingId === confirmDelete.id && <Loader2 size={13} className="animate-spin" />}
                Delete Project
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
