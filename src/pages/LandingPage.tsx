import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, CheckCircle2, FolderKanban, MessageSquare, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Team Messaging',
    description: 'Focused channels for teams, with one-click conversion from discussions to tracked tasks.',
  },
  {
    icon: BookOpen,
    title: 'Knowledge Base',
    description: 'Structured company playbooks, SOPs, and engineering docs in one searchable space.',
  },
  {
    icon: FolderKanban,
    title: 'Projects & Tasks',
    description: 'Clear ownership, milestones, and progress tracking without tool sprawl.',
  },
]

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-100 bg-white/90 backdrop-blur-xs sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="default" className="mb-4">
            Indian-First Unified Collaboration
          </Badge>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Where team conversations, knowledge, and execution stay connected.
          </h1>
          <p className="mt-5 text-base text-slate-600 sm:text-lg">
            KaryaSetu brings structured messaging, living documentation, and project tracking into one
            calm, enterprise-ready workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/app">
              <Button size="lg" className="gap-2">
                Explore Live Demo
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="outline" size="lg">
                Create Workspace
              </Button>
            </Link>
          </div>
        </div>

        {/* Feature Cards */}
        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <Card key={feat.title} className="border-slate-200/80 transition-shadow hover:shadow-md">
                <CardContent className="p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{feat.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Trust Bar */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-8 px-4 text-sm text-slate-600">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            Workspace-isolated data
          </span>
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
            Conversation-to-task workflow
          </span>
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
            Built for desktop, tablet & mobile
          </span>
        </div>
      </section>
    </div>
  )
}
