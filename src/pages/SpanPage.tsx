import { useEffect, useState } from 'react'
import { Menu, Play, Plus, SlidersHorizontal, X } from 'lucide-react'
import './SpanPage.css'

const CLIENT_LOGOS = ['Vercel', 'Linear', 'Raycast', 'Supabase', 'Cloudflare', 'Modal']

const SOLUTION_CARDS = [
  {
    title: 'Deterministic Routing',
    desc: 'Sub-12ms inference routing across global GPU regions with automatic failover.',
  },
  {
    title: 'Zero-Cold-Start Pools',
    desc: 'Pre-warmed container snapshots keep p99 latency flat under sudden traffic spikes.',
  },
  {
    title: 'Unified Observability',
    desc: 'Token-level telemetry, trace waterfalls, and cost attribution in one control plane.',
  },
]

const PROCESS_STEPS = [
  { step: '01', title: 'Connect Your Weights', desc: 'Point Span to HuggingFace, S3, or private OCI registries.' },
  { step: '02', title: 'Configure Edge Policies', desc: 'Set latency budgets, fallback models, and regional residency.' },
  { step: '03', title: 'Ship via Single Endpoint', desc: 'Drop-in OpenAI-compatible SDK with built-in streaming and retries.' },
]

const FEATURES = [
  { title: 'Adaptive Batching', desc: 'Continuous token batching maximizes GPU utilization without adding tail latency.' },
  { title: 'Speculative Decoding', desc: 'Up to 2.4x faster token generation using verified draft-model pipelines.' },
  { title: 'Private VPC Peering', desc: 'Keep prompts and embeddings inside isolated tenant networks.' },
  { title: 'Semantic Caching', desc: 'Serve repeated queries from edge memory in under 4ms.' },
  { title: 'Instant Rollbacks', desc: 'Shift traffic between model revisions atomically with zero dropped streams.' },
  { title: 'Granular Quotas', desc: 'Enforce per-workspace token limits and rate policies at the edge.' },
]

const FAQS = [
  {
    q: 'How does Span keep p95 latency under 12ms?',
    a: 'Span terminates TLS at the nearest edge POP and routes directly to pre-warmed GPU pools over private backbone links.',
  },
  {
    q: 'Can we run Span in a single-region or India-resident setup?',
    a: 'Yes. Regional pinning locks inference, caching, and telemetry storage to your chosen jurisdiction.',
  },
  {
    q: 'Is the SDK compatible with existing OpenAI clients?',
    a: 'Yes. Update your base URL and API key to route existing streaming and tool-calling workloads through Span.',
  },
]

export function SpanPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [introDismissed, setIntroDismissed] = useState(() =>
    typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('span_intro_dismissed') === '1' : false
  )
  const [accentVariant, setAccentVariant] = useState<'blue' | 'cyan'>('blue')
  const [statMode, setStatMode] = useState<'latency' | 'throughput'>('latency')

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false)
        setMobileMenuOpen(false)
        setCustomizerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const dismissIntro = () => {
    setIntroDismissed(true)
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('span_intro_dismissed', '1')
    }
  }

  const accentColor = accentVariant === 'blue' ? '#416dff' : '#22d3ee'

  return (
    <div className="span-page" style={{ ['--accent' as string]: accentColor }}>
      {/* Header */}
      <header className="span-nav">
        <a href="#top" className="flex items-center gap-2 font-semibold tracking-tight text-white">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: accentColor }} />
          <span>Span</span>
          <span className="rounded-md border border-white/15 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
            v2.4
          </span>
        </a>

        <nav aria-label="Span sections" className="span-nav-capsule">
          <a href="#solutions" className="text-slate-300 hover:text-white">Solutions</a>
          <a href="#process" className="text-slate-300 hover:text-white">Process</a>
          <a href="#features" className="text-slate-300 hover:text-white">Features</a>
          <a href="#integrations" className="text-slate-300 hover:text-white">Integrations</a>
          <a href="#faq" className="text-slate-300 hover:text-white">FAQ</a>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizerOpen((v) => !v)}
            aria-label="Customize preview"
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 hover:bg-white/10"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <a
            href="#cta"
            className="hidden sm:inline-flex items-center rounded-2xl bg-white px-4 py-2 text-sm font-medium text-slate-950 hover:bg-slate-200"
          >
            Deploy Now
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            className="md:hidden rounded-xl border border-white/15 bg-white/5 p-2 text-white"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-[#000309] px-8 pt-24 pb-8 md:hidden">
          <div className="flex flex-col gap-6 text-xl font-medium">
            {['#solutions', '#process', '#features', '#integrations', '#faq'].map((href) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-white/10 pb-3 capitalize text-white"
              >
                {href.slice(1)}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* One-time Customization Intro / Panel */}
      {(!introDismissed || customizerOpen) && (
        <aside
          aria-label="Preview customization"
          className="fixed left-6 top-20 z-40 w-64 rounded-2xl border border-white/15 bg-[#07101ef2] p-4 shadow-xl backdrop-blur"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
              Customize Span
            </span>
            <button
              type="button"
              onClick={() => {
                dismissIntro()
                setCustomizerOpen(false)
              }}
              aria-label="Dismiss customizer"
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setAccentVariant('blue')}
              className={`rounded-xl border px-3 py-2 ${accentVariant === 'blue' ? 'border-[#416dff] bg-[#416dff]/20' : 'border-white/15'}`}
            >
              Electric Blue
            </button>
            <button
              type="button"
              onClick={() => setAccentVariant('cyan')}
              className={`rounded-xl border px-3 py-2 ${accentVariant === 'cyan' ? 'border-cyan-400 bg-cyan-400/20' : 'border-white/15'}`}
            >
              Arctic Cyan
            </button>
            <button
              type="button"
              onClick={() => setStatMode('latency')}
              className={`rounded-xl border px-3 py-2 ${statMode === 'latency' ? 'border-white/40 bg-white/10' : 'border-white/15'}`}
            >
              Latency Stats
            </button>
            <button
              type="button"
              onClick={() => setStatMode('throughput')}
              className={`rounded-xl border px-3 py-2 ${statMode === 'throughput' ? 'border-white/40 bg-white/10' : 'border-white/15'}`}
            >
              Scale Stats
            </button>
          </div>
        </aside>
      )}

      {/* Hero */}
      <section id="top" className="span-hero">
        <div className="mx-auto max-w-[720px]">
          <div className="inline-flex items-center gap-2 rounded-[14px] border border-[#91b1ff33] bg-[#1b387d88] p-1 pr-3 text-xs">
            <span className="rounded-[10px] px-2 py-0.5 font-medium text-white" style={{ background: accentColor }}>
              New
            </span>
            <span>Span Edge Mesh 2.4 is live</span>
          </div>

          <h1>AI infrastructure built for deterministic speed</h1>
          <p className="mx-auto max-w-[440px] text-base text-[#8d929c]">
            Route, cache, and observe production model workloads across global GPU regions with zero cold starts.
          </p>

          <div className="mt-6 mb-12 flex flex-wrap justify-center gap-3">
            <a
              href="#cta"
              className="inline-flex min-h-[44px] items-center rounded-2xl bg-white px-6 py-3 text-sm font-medium text-slate-950 hover:bg-slate-200"
            >
              Start Building
            </a>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-medium text-white hover:bg-white/10"
            >
              <Play className="h-4 w-4" />
              Watch Demo
            </button>
          </div>

          {/* 3-Column Horizontal Stats */}
          <div className="mx-auto grid w-[350px] max-w-full grid-cols-3 gap-4 rounded-[30px] bg-[#07101e99] p-4 text-left">
            <div>
              <span className="font-mono text-[11px] uppercase text-[#8d929c]">Uptime</span>
              <strong className="mt-6 block text-xl">{statMode === 'latency' ? '99.99%' : '1.4B+'}</strong>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-[#8d929c]">
                {statMode === 'latency' ? 'P95' : 'Regions'}
              </span>
              <strong className="mt-6 block text-xl">{statMode === 'latency' ? '<12ms' : '140+'}</strong>
            </div>
            <div>
              <span className="font-mono text-[11px] uppercase text-[#8d929c]">Cold Start</span>
              <strong className="mt-6 block text-xl">0ms</strong>
            </div>
          </div>
        </div>

        {/* Dashboard Preview */}
        <div className="span-shell mt-16 rounded-t-[32px] border border-b-0 border-white/15 bg-[#07101e] p-6 text-left shadow-2xl">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <span className="font-mono text-xs text-slate-400">span-control-plane · eu-south / ap-south-1</span>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-300">
              All clusters healthy
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="text-xs text-slate-400">Active Requests / sec</p>
              <p className="mt-2 text-2xl font-semibold">48,920</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="text-xs text-slate-400">Edge Cache Hit Rate</p>
              <p className="mt-2 text-2xl font-semibold">94.2%</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="text-xs text-slate-400">Token Throughput</p>
              <p className="mt-2 text-2xl font-semibold">312k/s</p>
            </div>
          </div>
        </div>
      </section>

      {/* Client Marquee */}
      <section className="span-section py-12">
        <div className="span-shell span-marquee">
          <div className="span-marquee-track font-mono text-sm uppercase tracking-widest text-slate-400">
            {[...CLIENT_LOGOS, ...CLIENT_LOGOS].map((logo, idx) => (
              <span key={`${logo}-${idx}`} className="px-4">
                {logo}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Problem & 3 Solution Cards */}
      <section id="solutions" className="span-section">
        <div className="span-shell">
          <div className="mx-auto mb-14 max-w-[540px] text-center">
            <h2>Inference shouldn&apos;t stall at scale</h2>
            <p className="mt-4 text-[#8d929c]">
              Eliminate cold starts, unpredictable tail latency, and fragmented multi-provider SDKs.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {SOLUTION_CARDS.map((card) => (
              <article key={card.title} className="span-surface p-7">
                <h3 className="text-xl font-semibold">{card.title}</h3>
                <p className="mt-3 text-sm text-[#8d929c]">{card.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Step Process */}
      <section id="process" className="span-section">
        <div className="span-shell grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <h2>From model weights to global edge in minutes</h2>
            <div className="mt-8 space-y-6">
              {PROCESS_STEPS.map((s) => (
                <div key={s.step} className="flex gap-4 border-b border-white/10 pb-5">
                  <span className="font-mono text-xs text-[#416dff]">{s.step}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{s.title}</h3>
                    <p className="mt-1 text-sm text-[#8d929c]">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="span-surface flex aspect-video flex-col items-center justify-center p-8 text-center">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-950 hover:scale-105 transition-transform"
              aria-label="Play product walkthrough video"
            >
              <Play className="h-6 w-6 ml-0.5" />
            </button>
            <p className="mt-4 text-sm text-slate-300">Watch 90-second architecture walkthrough</p>
          </div>
        </div>
      </section>

      {/* 6 Feature Cards */}
      <section id="features" className="span-section">
        <div className="span-shell">
          <div className="mx-auto mb-14 max-w-[520px] text-center">
            <h2>Built for production teams</h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="span-surface p-6">
                <h3 className="text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-[#8d929c]">{f.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Integrations Orbit */}
      <section id="integrations" className="span-section">
        <div className="span-shell text-center">
          <h2>Connects with your existing stack</h2>
          <div className="span-orbit mt-12">
            <div className="span-orbit-ring" />
            <div className="span-orbit-ring inner" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="rounded-2xl border border-white/20 bg-[#07101e] px-5 py-3 font-semibold">
                Span Core
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="span-section">
        <div className="span-shell max-w-[760px]">
          <h2 className="mb-8 text-center">Frequently asked questions</h2>
          <div className="divide-y divide-white/15 border-y border-white/15">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between py-5 text-left font-medium"
                  >
                    <span>{item.q}</span>
                    <Plus className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-45' : ''}`} />
                  </button>
                  {isOpen && <p className="pb-5 text-sm text-[#8d929c]">{item.a}</p>}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Final CTA & Footer */}
      <section id="cta" className="span-section text-center">
        <div className="span-shell span-surface p-12">
          <h2>Ready to deploy Span?</h2>
          <p className="mx-auto mt-3 max-w-[420px] text-sm text-[#8d929c]">
            Start with our developer preview or talk with infrastructure engineering.
          </p>
          <a
            href="#top"
            className="mt-6 inline-flex min-h-[44px] items-center rounded-2xl bg-white px-6 py-3 text-sm font-medium text-slate-950"
          >
            Get Started
          </a>
        </div>
      </section>

      <footer className="border-t border-white/10 py-10 text-center text-xs text-[#8d929c]">
        <div className="span-shell flex flex-col items-center justify-between gap-4 sm:flex-row">
          <span>Span Infrastructure</span>
          <span>Local preview route inside KaryaSetu</span>
        </div>
      </footer>

      {/* Video Lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Span demo video"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur"
        >
          <div className="w-full max-w-4xl rounded-3xl border border-white/15 bg-[#07101e] p-4">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close video"
                className="rounded-lg border border-white/15 p-1.5 text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <iframe
              className="aspect-video w-full rounded-xl"
              src="https://www.youtube.com/embed/dFAiz3WhCGk?autoplay=1"
              title="Span product demo"
              allow="autoplay; encrypted-media"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  )
}
