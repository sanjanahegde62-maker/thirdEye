import { useState } from 'react'
import { X, Loader2, FolderPlus, Github } from 'lucide-react'
import { createProject, importProject } from '../services/api/projects'

export default function CreateProjectModal({ onClose, onProjectCreated }) {
  const [mode, setMode] = useState('create') // 'create' | 'import'
  const [name, setName] = useState('')
  const [repositoryUrl, setRepositoryUrl] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('Project name is required.')
      return
    }
    if (mode === 'import' && !repositoryUrl.trim()) {
      setError('A GitHub repository HTTPS URL is required to import.')
      return
    }

    setSubmitting(true)
    try {
      const project =
        mode === 'import'
          ? await importProject(name.trim(), repositoryUrl.trim(), description.trim() || null)
          : await createProject({
              name: name.trim(),
              repositoryUrl: repositoryUrl.trim() || null,
              description: description.trim() || null,
              status: 'ACTIVE',
            })
      onProjectCreated(project)
    } catch (err) {
      setError(err.message || 'Failed to create project.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-obsidian-850 p-6 shadow-elevated">
        <div className="flex items-center justify-between border-b border-border-subtle pb-4">
          <div>
            <h2 className="text-base font-semibold text-white">New Security Project</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Create a standalone project or link a GitHub repository.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-obsidian-900 p-1 border border-border-subtle">
          <button
            type="button"
            onClick={() => { setMode('create'); setError('') }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'create'
                ? 'bg-obsidian-800 text-white shadow-panel'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FolderPlus size={14} /> Blank Project
          </button>
          <button
            type="button"
            onClick={() => { setMode('import'); setError('') }}
            className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'import'
                ? 'bg-obsidian-800 text-white shadow-panel'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Github size={14} /> Import GitHub Repo
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="modal-project-name" className="block text-xs font-medium text-slate-300">
              Project Name <span className="text-red-400">*</span>
            </label>
            <input
              id="modal-project-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Payment Gateway API"
              maxLength={160}
              required
              className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
            />
          </div>

          <div>
            <label htmlFor="modal-repo-url" className="block text-xs font-medium text-slate-300">
              Repository URL{' '}
              {mode === 'import' ? (
                <span className="text-red-400">*</span>
              ) : (
                <span className="text-slate-500">(optional)</span>
              )}
            </label>
            <input
              id="modal-repo-url"
              type="url"
              value={repositoryUrl}
              onChange={(e) => setRepositoryUrl(e.target.value)}
              placeholder="https://github.com/org/repo"
              required={mode === 'import'}
              className="mt-1.5 w-full rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
            />
          </div>

          <div>
            <label htmlFor="modal-project-desc" className="block text-xs font-medium text-slate-300">
              Description <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="modal-project-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="Brief scope or service description..."
              className="mt-1.5 w-full resize-none rounded-lg border border-border bg-obsidian-900 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyber"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-obsidian-800 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-cyber px-4 py-2 text-xs font-semibold text-obsidian-950 hover:bg-cyber-hover disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              {mode === 'import' ? 'Import Repository' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
