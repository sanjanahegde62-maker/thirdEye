import { useState, useEffect, useCallback } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Bot,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Play,
  Copy,
  Check,
  Terminal,
  Cpu,
  ShieldAlert,
  FlaskConical,
  Database,
  Zap,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import Button from '../components/Button'
import { getSystemStatus } from '../services/api/dashboard'
import { getProjects } from '../services/api/projects'
import { getReviewsByProject } from '../services/api/reviews'
import { getFindingsByReview, getFindingsSummary } from '../services/api/findings'
import { getTests } from '../services/api/tests'

const TOOL_STEPS = [
  { id: 'projects', label: 'List projects', tool: 'list_projects', icon: Database },
  { id: 'reviews', label: 'List reviews', tool: 'list_reviews', icon: Terminal },
  { id: 'findings', label: 'Get findings', tool: 'get_findings', icon: ShieldAlert },
  { id: 'summary', label: 'Findings summary', tool: 'get_findings_summary', icon: Zap },
  { id: 'tests', label: 'Get generated tests', tool: 'get_tests', icon: FlaskConical },
]

const MCP_SNIPPET = `{
  "mcpServers": {
    "thirdeye": {
      "command": "node",
      "args": ["./mcp-server/build/index.js"],
      "env": {
        "THIRDEYE_API_BASE_URL": "http://localhost:8080"
      }
    }
  }
}`

export default function BobIntegration() {
  const { activeProject } = useOutletContext()

  const [sysStatus, setSysStatus] = useState(null)
  const [sysError, setSysError] = useState('')
  const [checkingSys, setCheckingSys] = useState(true)

  const [running, setRunning] = useState(false)
  const [stepState, setStepState] = useState({})
  const [results, setResults] = useState({})
  const [expanded, setExpanded] = useState({})
  const [copiedConfig, setCopiedConfig] = useState(false)

  const checkBackend = useCallback(async () => {
    setCheckingSys(true)
    setSysError('')
    try {
      const data = await getSystemStatus()
      setSysStatus(data)
    } catch (err) {
      setSysStatus(null)
      setSysError(err.message || 'Backend API unreachable.')
    } finally {
      setCheckingSys(false)
    }
  }, [])

  useEffect(() => {
    checkBackend()
  }, [checkBackend])

  const runToolSequence = async () => {
    setRunning(true)
    setStepState({})
    setResults({})
    setExpanded({})

    try {
      setStepState((p) => ({ ...p, projects: 'running' }))
      const projs = await getProjects()
      setStepState((p) => ({ ...p, projects: 'done' }))
      setResults((p) => ({ ...p, projects: projs }))

      const targetProject = activeProject || projs?.[0]
      if (!targetProject) {
        throw new Error('No projects available. Create a project first to inspect reviews and findings.')
      }

      setStepState((p) => ({ ...p, reviews: 'running' }))
      const revs = await getReviewsByProject(targetProject.id)
      setStepState((p) => ({ ...p, reviews: 'done' }))
      setResults((p) => ({ ...p, reviews: revs }))

      const targetReview = revs?.[0]
      if (!targetReview) {
        throw new Error(`Project "${targetProject.name}" has no reviews yet.`)
      }

      setStepState((p) => ({ ...p, findings: 'running' }))
      const finds = await getFindingsByReview(targetReview.id)
      setStepState((p) => ({ ...p, findings: 'done' }))
      setResults((p) => ({ ...p, findings: finds }))

      setStepState((p) => ({ ...p, summary: 'running' }))
      const sum = await getFindingsSummary(targetReview.id)
      setStepState((p) => ({ ...p, summary: 'done' }))
      setResults((p) => ({ ...p, summary: sum }))

      setStepState((p) => ({ ...p, tests: 'running' }))
      const tsts = await getTests(targetReview.id)
      setStepState((p) => ({ ...p, tests: 'done' }))
      setResults((p) => ({ ...p, tests: tsts }))
      setExpanded({ summary: true })
    } catch (err) {
      const failedStep = TOOL_STEPS.find((s) => stepState[s.id] === 'running')?.id || 'projects'
      setStepState((p) => {
        const next = { ...p }
        for (const k of Object.keys(next)) {
          if (next[k] === 'running') next[k] = 'error'
        }
        if (!Object.values(next).includes('error')) next[failedStep] = 'error'
        return next
      })
      setResults((p) => ({ ...p, error: err.message || 'MCP workflow execution failed.' }))
    } finally {
      setRunning(false)
    }
  }

  const handleCopyConfig = async () => {
    try {
      await navigator.clipboard.writeText(MCP_SNIPPET)
      setCopiedConfig(true)
      setTimeout(() => setCopiedConfig(false), 2000)
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-white">IBM Bob MCP Integration</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Optional Model Context Protocol adapter exposing ThirdEye REST endpoints to IBM Bob agents.
          </p>
        </div>

        <Button variant="primary" size="sm" icon={Play} onClick={runToolSequence} disabled={running || !sysStatus}>
          {running ? 'Running MCP Tools...' : 'Run Live Tool Check'}
        </Button>
      </div>

      {/* Live Backend & MCP Readiness Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyber/15 text-cyber">
                <Bot size={16} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">Bridge Status</h2>
                <p className="text-[11px] text-slate-400">Live Spring Boot API &amp; Analysis Engine check</p>
              </div>
            </div>

            {checkingSys ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-obsidian-800 px-2.5 py-1 text-[11px] text-slate-300">
                <Loader2 size={11} className="animate-spin" /> Checking
              </span>
            ) : sysStatus ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <CheckCircle2 size={12} /> API Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-500/30 px-2.5 py-1 text-[11px] font-medium text-red-300">
                <AlertCircle size={12} /> Unavailable
              </span>
            )}
          </div>

          {sysError ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {sysError}
            </div>
          ) : sysStatus ? (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-border-subtle bg-obsidian-900/70 p-3">
                <p className="text-slate-500">Analysis Engine</p>
                <p className="mt-1 font-medium text-slate-200">{sysStatus.engine}</p>
              </div>
              <div className="rounded-lg border border-border-subtle bg-obsidian-900/70 p-3">
                <p className="text-slate-500">MCP Tools Exposed</p>
                <p className="mt-1 font-mono font-medium text-cyber">
                  {sysStatus.mcpServer?.tools?.length ?? 9} tools (stdio)
                </p>
              </div>
            </div>
          ) : null}

          <p className="text-[11px] text-slate-500">
            Note: IBM Bob MCP runs as a local stdio process (<code className="font-mono text-slate-300">mcp-server/build/index.js</code>).
            ThirdEye operates fully without running the MCP server.
          </p>
        </div>

        {/* mcp.json snippet */}
        <div className="rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Cpu size={15} className="text-cyber" />
              <h2 className="text-sm font-semibold text-white">IBM Bob <code className="font-mono text-xs text-cyber">mcp.json</code></h2>
            </div>
            <Button variant="outline" size="sm" icon={copiedConfig ? Check : Copy} onClick={handleCopyConfig}>
              {copiedConfig ? 'Copied' : 'Copy Config'}
            </Button>
          </div>
          <pre className="flex-1 overflow-x-auto rounded-lg bg-obsidian-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-300 border border-border-subtle">
            {MCP_SNIPPET}
          </pre>
        </div>
      </div>

      {/* Interactive tool check results */}
      {results.error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
          {results.error}
        </div>
      )}

      <div className="space-y-2.5">
        {TOOL_STEPS.map((step) => {
          const Icon = step.icon
          const state = stepState[step.id] || 'idle'
          const data = results[step.id]
          const isOpen = !!expanded[step.id]
          return (
            <div key={step.id} className="rounded-xl border border-border-subtle bg-obsidian-850 overflow-hidden">
              <button
                onClick={() => data !== undefined && setExpanded((p) => ({ ...p, [step.id]: !p[step.id] }))}
                disabled={data === undefined}
                className="flex w-full items-center justify-between px-4 py-3 text-left disabled:cursor-default"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-obsidian-800 text-slate-300">
                    {state === 'running' ? <Loader2 size={14} className="animate-spin text-cyber" /> : <Icon size={14} />}
                  </span>
                  <div>
                    <p className="text-xs font-medium text-white">{step.label}</p>
                    <p className="font-mono text-[11px] text-slate-500">{step.tool}()</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    state === 'done' ? 'bg-emerald-500/15 text-emerald-300' :
                    state === 'running' ? 'bg-cyber/15 text-cyber' :
                    state === 'error' ? 'bg-red-500/15 text-red-300' :
                    'bg-obsidian-800 text-slate-500'
                  }`}>
                    {state}
                  </span>
                  {data !== undefined && (isOpen ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronRight size={14} className="text-slate-400" />)}
                </div>
              </button>
              {isOpen && data !== undefined && (
                <div className="border-t border-border-subtle bg-obsidian-950/70 p-4">
                  <pre className="max-h-60 overflow-auto font-mono text-[11px] text-slate-300">
                    {JSON.stringify(data, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
