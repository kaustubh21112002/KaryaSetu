import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FolderKanban,
  Lock,
  Menu,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react'
import { Logo } from '@/components/shared/Logo'

const PIPELINE_STAGES = [
  {
    id: 'conversation',
    label: 'Conversation',
    detail: 'Thread in #ops-q4: "Vendor onboarding needs finance sign-off before Friday."',
  },
  {
    id: 'decision',
    label: 'Decision',
    detail: 'Captured from thread with source message link preserved.',
  },
  {
    id: 'task',
    label: 'Task',
    detail: 'Assigned to Operations · Priority: High · Linked to Q4 Vendor Rollout.',
  },
  {
    id: 'approval',
    label: 'Approval',
    detail: 'Routed to Workspace Admin for review (Planned workflow stage).',
  },
  {
    id: 'completion',
    label: 'Completion',
    detail: 'Status moved to Done with linked documentation updated.',
  },
  {
    id: 'audit',
    label: 'Audit',
    detail: 'Workspace-scoped activity & DPDP audit record preserved.',
  },
] as const

const CAPABILITIES = [
  {
    icon: MessageSquare,
    title: 'Team Communication',
    status: 'Available',
    desc: 'Chat in public or private channels, send direct messages, reply in threads and share files.',
  },
  {
    icon: FolderKanban,
    title: 'Projects & Tasks',
    status: 'Available',
    desc: 'Workspace-scoped projects, list and Kanban task views, and direct message-to-task conversion.',
  },
  {
    icon: BookOpen,
    title: 'Shared Knowledge',
    status: 'Available',
    desc: 'Create pages, add comments and restore earlier versions.',
  },
  {
    icon: Sparkles,
    title: 'Contextual AI Assistance',
    status: 'Planned',
    desc: 'Permission-filtered retrieval scoped strictly to your active workspace and role.',
  },
  {
    icon: Workflow,
    title: 'Approvals & Automation',
    status: 'Planned',
    desc: 'Structured decision ledgers and human-in-the-loop approval workflows.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy & Administration',
    status: 'Available',
    desc: 'Control workspace access with Owner, Admin, Member and Guest roles. API keys are stored as hashes, with audit records for accountability.',
  },
] as const

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeStageIndex, setActiveStageIndex] = useState(0)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const activeStage = PIPELINE_STAGES[activeStageIndex]

  return (
    <div className="min-h-screen bg-[#050914] text-[#F5F7FB] antialiased selection:bg-[#3B82F6]/30">
      {/* A. Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050914]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-[6px]">
            <Logo variant="dark" />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm text-[#9AA7B8] md:flex">
            <a href="#problem" className="hover:text-[#F5F7FB] transition-colors">Problem</a>
            <a href="#approach" className="hover:text-[#F5F7FB] transition-colors">Approach</a>
            <a href="#capabilities" className="hover:text-[#F5F7FB] transition-colors">Capabilities</a>
            <a href="#how-it-works" className="hover:text-[#F5F7FB] transition-colors">How it works</a>
            <a href="#privacy" className="hover:text-[#F5F7FB] transition-colors">Privacy</a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#9AA7B8] hover:text-[#F5F7FB] transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors"
            >
              Explore KaryaSetu
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-[#0A1220] text-[#F5F7FB] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#0A1220] px-4 py-5 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-3 text-sm">
              {[
                ['#problem', 'Problem'],
                ['#approach', 'Approach'],
                ['#capabilities', 'Capabilities'],
                ['#how-it-works', 'How it works'],
                ['#privacy', 'Privacy'],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-[#9AA7B8] hover:bg-white/5 hover:text-[#F5F7FB]"
                >
                  {label}
                </a>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-white/10 px-4 py-2.5 text-center text-sm font-medium text-[#F5F7FB]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg bg-[#3B82F6] px-4 py-2.5 text-center text-sm font-medium text-white"
                >
                  Explore KaryaSetu
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* B. Hero */}
        <section className="relative overflow-hidden border-b border-white/10 pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-80 max-w-3xl rounded-full bg-[#3B82F6]/15 blur-3xl"
          />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0A1220] px-3.5 py-1 text-xs font-medium text-[#14B8A6]">
                Indian-first business collaboration &amp; operations
              </p>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-[#F5F7FB] sm:text-5xl lg:text-6xl">
                Turn every conversation into meaningful work.
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#9AA7B8] sm:text-lg">
                Bring messages, tasks, decisions and approvals together in one workspace.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  to="/register"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#1D4ED8] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors sm:w-auto"
                >
                  Get started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#capabilities"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-[#0A1220] px-6 py-2.5 text-sm font-medium text-[#F5F7FB] hover:bg-[#101B2B] transition-colors sm:w-auto"
                >
                  Explore the platform
                </a>
              </div>
            </div>

            {/* Interactive Workspace Preview */}
            <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-white/10 bg-[#0A1220] p-4 shadow-2xl sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <span className="text-xs font-medium text-[#9AA7B8]">
                  Workspace Preview · Accountable Execution Path
                </span>
                <span className="rounded-md border border-[#14B8A6]/30 bg-[#14B8A6]/10 px-2 py-0.5 text-[11px] font-medium text-[#14B8A6]">
                  Interactive preview
                </span>
              </div>

              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Execution stages">
                {PIPELINE_STAGES.map((stage, idx) => {
                  const active = idx === activeStageIndex
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveStageIndex(idx)}
                      className={`min-h-[36px] rounded-[10px] px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#1D4ED8] text-white'
                          : 'border border-white/10 bg-[#101B2B] text-[#9AA7B8] hover:text-[#F5F7FB]'
                      }`}
                    >
                      {idx + 1}. {stage.label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-4 grid gap-4 rounded-xl border border-white/10 bg-[#101B2B] p-4 sm:grid-cols-12 sm:p-5">
                <div className="border-b border-white/10 pb-3 sm:col-span-4 sm:border-r sm:border-b-0 sm:pr-4 sm:pb-0">
                  <p className="text-xs font-medium text-[#9AA7B8]">
                    Workspace context
                  </p>
                  <div className="mt-2.5 space-y-2 text-xs">
                    <div className="rounded-lg bg-white/5 px-2.5 py-1.5 text-[#F5F7FB]">
                      #ops-q4 · Channel
                    </div>
                    <div className="rounded-lg px-2.5 py-1.5 text-[#9AA7B8]">
                      Q4 Vendor Rollout · Project
                    </div>
                    <div className="rounded-lg px-2.5 py-1.5 text-[#9AA7B8]">
                      Vendor Onboarding SOP · Doc
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-8">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">
                      Stage {activeStageIndex + 1} · {activeStage.label}
                    </p>
                    <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] text-[#9AA7B8]">
                      Demo
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#F5F7FB] sm:text-base">
                    {activeStage.detail}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* C. The Problem */}
        <section id="problem" className="border-b border-white/10 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">The problem</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F5F7FB]">
                  Work breaks down between chat and execution.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#9AA7B8] sm:text-base">
                  When teams use separate chats, documents and trackers, important details can get lost.
                </p>
              </div>
              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-white/10 bg-[#0A1220] p-6">
                  <ul className="space-y-4 text-sm text-[#F5F7FB]">
                    {[
                      'Important decisions disappear inside fast-moving chat channels.',
                      'Tasks lose the original conversation context and reasoning.',
                      'Responsibilities and ownership become unclear across teams.',
                      'Knowledge becomes scattered across unlinked documents.',
                      'Approvals and follow-ups are difficult to track or audit.',
                    ].map((point) => (
                      <li key={point} className="flex items-start gap-3 border-b border-white/10 pb-3 last:border-b-0 last:pb-0">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#3B82F6]" aria-hidden="true" />
                        <span className="text-[#9AA7B8]">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* D. The KaryaSetu Approach */}
        <section id="approach" className="border-b border-white/10 bg-[#0A1220]/50 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">The KaryaSetu approach</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F5F7FB]">
                One continuous chain from discussion to audit.
              </h2>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              {PIPELINE_STAGES.map((stage, idx) => (
                <div
                  key={stage.id}
                  className="rounded-xl border border-white/10 bg-[#101B2B] p-4"
                >
                  <p className="text-xs font-mono text-[#9AA7B8]">0{idx + 1}</p>
                  <p className="mt-2 text-sm font-semibold text-[#F5F7FB]">{stage.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* E. Product Capabilities */}
        <section id="capabilities" className="border-b border-white/10 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">Product capabilities</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F5F7FB]">
                Built for daily team execution.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon
                return (
                  <article
                    key={cap.title}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0A1220] p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#101B2B] text-[#3B82F6]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            cap.status === 'Available'
                              ? 'bg-[#14B8A6]/15 text-[#14B8A6]'
                              : 'bg-white/10 text-[#9AA7B8]'
                          }`}
                        >
                          {cap.status}
                        </span>
                      </div>
                      <h3 className="mt-4 text-lg font-semibold text-[#F5F7FB]">{cap.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#9AA7B8]">{cap.desc}</p>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* F. How It Works */}
        <section id="how-it-works" className="border-b border-white/10 bg-[#0A1220]/50 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">How it works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F5F7FB]">
                Three steps to accountable execution.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  title: 'Bring conversations and team knowledge together',
                  desc: 'Organize channels, direct messages, and hierarchical docs inside a single workspace.',
                },
                {
                  step: '02',
                  title: 'Convert decisions into assigned and trackable work',
                  desc: 'Turn chat messages into tasks with clear project links, priorities, and ownership.',
                },
                {
                  step: '03',
                  title: 'Follow progress, approvals and completion in one place',
                  desc: 'Track status across list and Kanban views with versioned docs and audit trails.',
                },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl border border-white/10 bg-[#101B2B] p-6">
                  <span className="font-mono text-xs text-[#3B82F6]">{item.step}</span>
                  <h3 className="mt-3 text-base font-semibold text-[#F5F7FB]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9AA7B8]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* G. Connected Work */}
        <section className="border-b border-white/10 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="rounded-2xl border border-white/10 bg-[#0A1220] p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">Connected work</p>
                <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] text-[#9AA7B8]">
                  Demonstration
                </span>
              </div>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#F5F7FB] sm:text-3xl">
                Every task remembers why it exists.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9AA7B8] sm:text-base">
                Link messages to tasks, group work into projects and keep important decisions in one place.
              </p>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                <div className="rounded-[14px] border border-white/10 bg-[#101B2B] p-4">
                  <p className="text-xs font-mono text-[#14B8A6]">1. Originating Message</p>
                  <p className="mt-2 text-sm font-medium text-[#F5F7FB]">#ops-q4 thread</p>
                  <p className="mt-1 text-xs text-[#9AA7B8]">
                    &ldquo;Confirm vendor GSTIN &amp; bank verification before PO release.&rdquo;
                  </p>
                </div>
                <div className="rounded-[14px] border border-white/10 bg-[#101B2B] p-4">
                  <p className="text-xs font-mono text-[#3B82F6]">2. Resulting Task</p>
                  <p className="mt-2 text-sm font-medium text-[#F5F7FB]">Verify vendor compliance docs</p>
                  <p className="mt-1 text-xs text-[#9AA7B8]">
                    Linked to source message · Priority: High
                  </p>
                </div>
                <div className="rounded-[14px] border border-white/10 bg-[#101B2B] p-4">
                  <p className="text-xs font-mono text-[#9AA7B8]">3. Project &amp; Knowledge</p>
                  <p className="mt-2 text-sm font-medium text-[#F5F7FB]">Q4 Vendor Rollout</p>
                  <p className="mt-1 text-xs text-[#9AA7B8]">
                    Checklist &amp; versioned SOP in Knowledge
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* H. Privacy and Control */}
        <section id="privacy" className="border-b border-white/10 bg-[#0A1220]/50 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-wider text-[#14B8A6]">Privacy and control</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#F5F7FB]">
                Designed for workspace isolation and accountability.
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {[
                {
                  title: 'Workspace-based access',
                  desc: 'Data queries and mutations are scoped to your active workspace.',
                },
                {
                  title: 'Role-aware permissions',
                  desc: 'Owner, Admin, Member and Guest roles are enforced by the database.',
                },
                {
                  title: 'Controlled access to knowledge',
                  desc: 'Restricted pages and private channels limit visibility to authorized members.',
                },
                {
                  title: 'Accountable activity and administration',
                  desc: 'Hashed API keys, immutable ownership fields, and workspace-scoped audit logging.',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#101B2B] p-5">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#14B8A6]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5F7FB]">{item.title}</h3>
                    <p className="mt-1 text-sm text-[#9AA7B8]">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* I. Final CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <div className="rounded-2xl border border-white/10 bg-[#0A1220] p-8 sm:p-12">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#14B8A6]" aria-hidden="true" />
              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#F5F7FB]">
                Give every conversation a path to completion.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[#9AA7B8] sm:text-base">
                Create your workspace or sign in to start connecting team discussions, docs, and tasks.
              </p>
              <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  to="/register"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#1D4ED8] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors sm:w-auto"
                >
                  Get started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-[#101B2B] px-6 py-2.5 text-sm font-medium text-[#F5F7FB] hover:bg-white/10 transition-colors sm:w-auto"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* J. Footer */}
      <footer className="border-t border-white/10 bg-[#050914] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#9AA7B8] sm:flex-row sm:px-6">
          <Logo variant="dark" />
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-[#F5F7FB]">Sign in</Link>
            <Link to="/register" className="hover:text-[#F5F7FB]">Create account</Link>
            <a href="#privacy" className="hover:text-[#F5F7FB]">Privacy &amp; Control</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
