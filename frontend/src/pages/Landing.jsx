import { Link } from 'react-router-dom'
import { Eye, ShieldCheck, GitPullRequest, FlaskConical, Bot, ArrowRight, Terminal } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const capabilities = [
  {
    icon: GitPullRequest,
    title: 'Diff-Aware Static Analysis',
    desc: 'Inspect code diffs for SQL injection, hardcoded credentials, unsafe deserialization, and dangerous execution paths.',
  },
  {
    icon: ShieldCheck,
    title: 'Persistent Finding Triage',
    desc: 'Filter by severity, category, and project. Suppress false positives with audit reasons and restore them anytime.',
  },
  {
    icon: FlaskConical,
    title: 'Regression Test Scaffolds',
    desc: 'Generate security test templates directly from findings with explicit execution-readiness status.',
  },
  {
    icon: Bot,
    title: 'IBM Bob MCP Ready',
    desc: 'Optional Model Context Protocol server exposes ThirdEye reviews, findings, and test generation to IBM Bob agents.',
  },
]

export default function Landing() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex flex-col">
      {/* Navbar */}
      <header className="border-b border-border-subtle bg-obsidian-900/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyber/15 border border-cyber/30 text-cyber">
              <Eye size={17} strokeWidth={2.2} />
            </div>
            <span className="text-base font-semibold tracking-tight text-white">ThirdEye AI</span>
          </Link>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard/overview"
                className="inline-flex items-center gap-2 rounded-lg bg-cyber px-4 py-2 text-xs font-semibold text-obsidian-950 hover:bg-cyber-hover transition-colors"
              >
                Open Console <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyber px-4 py-2 text-xs font-semibold text-obsidian-950 hover:bg-cyber-hover transition-colors"
                >
                  Create account <ArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-md border border-border bg-obsidian-900 px-3 py-1 text-xs font-medium text-cyber">
              <Terminal size={13} />
              <span>Application Security &amp; Code Review Platform</span>
            </div>

            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-white sm:text-5xl leading-tight">
              Deterministic security analysis for every code review.
            </h1>

            <p className="mt-5 max-w-2xl text-base text-slate-400 leading-relaxed">
              ThirdEye AI inspects pull request diffs, surfaces high-signal vulnerabilities with
              remediation guidance, tracks suppression state across reviews, and integrates with
              IBM Bob via MCP.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={user ? '/dashboard/overview' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-cyber px-5 py-2.5 text-sm font-semibold text-obsidian-950 hover:bg-cyber-hover transition-colors"
              >
                {user ? 'Go to Dashboard' : 'Start Free Workspace'}
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-obsidian-850 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-obsidian-800 transition-colors"
              >
                Sign in to Workspace
              </Link>
            </div>
          </div>

          {/* Feature grid */}
          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {capabilities.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-xl border border-border-subtle bg-obsidian-850 p-5 shadow-panel"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-obsidian-800 border border-border text-cyber">
                  <Icon size={17} />
                </div>
                <h2 className="mt-4 text-sm font-semibold text-white">{title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-obsidian-900/60 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 text-xs text-slate-500">
          <span>ThirdEye AI Security Platform</span>
          <span>Spring Boot · React · Model Context Protocol</span>
        </div>
      </footer>
    </div>
  )
}
