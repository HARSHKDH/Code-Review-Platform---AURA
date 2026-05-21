import { Link } from 'react-router-dom'
import { ArrowRight, Code2, FileText, BarChart3, Shield, Zap, Star, CheckCircle2, Sparkles, ChevronRight } from 'lucide-react'

const FEATURES = [
  {
    icon: FileText,
    title: 'AI Resume Builder',
    description: 'Upload your existing resume and watch AI detect, extract, and organize your information into stunning templates.',
    gradient: 'from-violet-600 to-purple-700',
  },
  {
    icon: Code2,
    title: 'Code Review Engine',
    description: 'Submit any project as a ZIP. Our AI analyzes security vulnerabilities, code quality, performance, and best practices.',
    gradient: 'from-amber-500 to-orange-600',
  },
  {
    icon: BarChart3,
    title: 'Track Your Progress',
    description: 'See how your scores improve across re-submissions. Detailed history shows your journey from beginner to expert.',
    gradient: 'from-blue-500 to-cyan-600',
  },
]

const STEPS = [
  { num: '01', title: 'Create your account', desc: 'Sign up in seconds — no credit card required.' },
  { num: '02', title: 'Upload or build', desc: 'Drop your resume or ZIP file. AI does the heavy lifting.' },
  { num: '03', title: 'Get actionable results', desc: 'Download polished PDFs or review detailed code analysis.' },
]

const TESTIMONIALS = [
  {
    quote: "Aura's code review caught a SQL injection vulnerability I completely missed. It's like having a senior engineer in your pocket.",
    name: 'Sarah Chen',
    role: 'Backend Engineer @ Stripe',
    initial: 'S',
  },
  {
    quote: "I uploaded my old resume and within seconds Aura had it filled into a beautiful Modern template. Landed 3 interviews that week.",
    name: 'Marcus Williams',
    role: 'Full-Stack Dev @ Vercel',
    initial: 'M',
  },
  {
    quote: "The score improvement tracking is gold. Went from 42 to 89 over three re-submissions. Best dev tool I've used in years.",
    name: 'Priya Sharma',
    role: 'Senior Engineer @ Airbnb',
    initial: 'P',
  },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 overflow-x-hidden">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-glow-sm">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-display text-xl font-bold">Aura</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors">Features</a>
            <a href="#how-it-works" className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors">How it works</a>
            <a href="#testimonials" className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors">Testimonials</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="btn btn-ghost btn-sm hidden md:flex">Sign in</Link>
            <Link to="/signup" className="btn btn-primary btn-sm">Get started free</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-32 pb-24 px-6 overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 bg-aura-hero pointer-events-none" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-violet-600/8 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-violet-500/20 bg-violet-500/10 text-violet-300 text-xs font-medium mb-8 animate-fade-in">
            <Sparkles className="w-3 h-3" />
            Powered by Claude AI · Built for developers
          </div>

          <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight mb-6 animate-slide-up" style={{ animationDelay: '0.1s', animationFillMode: 'both' }}>
            Build your resume.
            <br />
            <span className="text-gradient">Review your code.</span>
            <br />
            <span className="italic text-zinc-400">Ship better.</span>
          </h1>

          <p className="text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto mb-10 leading-relaxed animate-slide-up" style={{ animationDelay: '0.2s', animationFillMode: 'both' }}>
            Aura uses AI to transform your resume into polished, recruiter-ready PDFs and give your codebase a thorough security and quality audit — all in one platform.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up" style={{ animationDelay: '0.3s', animationFillMode: 'both' }}>
            <Link to="/signup" className="btn btn-primary btn-lg gap-2 shadow-glow">
              Get started free <ArrowRight className="w-5 h-5" />
            </Link>
            <a href="#how-it-works" className="btn btn-secondary btn-lg">
              See how it works
            </a>
          </div>

          {/* Social proof */}
          <div className="mt-12 flex items-center justify-center gap-6 text-zinc-500 text-sm animate-fade-in" style={{ animationDelay: '0.5s', animationFillMode: 'both' }}>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              No credit card required
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              5 free reviews per day
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              Instant results
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
              Everything you need to
              <span className="text-gradient"> level up</span>
            </h2>
            <p className="text-zinc-400 max-w-xl mx-auto">
              From AI-powered resume parsing to deep code analysis — Aura is the complete toolkit for serious developers.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, description, gradient }) => (
              <div key={title} className="card glass-hover group">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center mb-5 shadow-glow-sm group-hover:scale-110 transition-transform duration-300`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-semibold text-zinc-100 mb-2 text-lg">{title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{description}</p>
              </div>
            ))}
          </div>

          {/* Detail cards */}
          <div className="mt-8 grid md:grid-cols-2 gap-6">
            <div className="card glass-hover">
              <div className="flex items-center gap-3 mb-4">
                <Shield className="w-5 h-5 text-violet-400" />
                <h3 className="font-semibold">Security First</h3>
              </div>
              <p className="text-zinc-400 text-sm mb-4">Every review checks for SQL injection, XSS, CSRF, hardcoded secrets, auth flaws, and 20+ other vulnerability classes.</p>
              <div className="flex flex-wrap gap-2">
                {['SQL Injection', 'XSS', 'CSRF', 'Path Traversal', 'Secret Leaks'].map(tag => (
                  <span key={tag} className="badge badge-red">{tag}</span>
                ))}
              </div>
            </div>
            <div className="card glass-hover">
              <div className="flex items-center gap-3 mb-4">
                <Zap className="w-5 h-5 text-amber-400" />
                <h3 className="font-semibold">Detailed Scoring</h3>
              </div>
              <p className="text-zinc-400 text-sm mb-4">Get an overall score out of 100 plus category breakdowns for Security, Quality, Performance, and Best Practices.</p>
              <div className="space-y-2">
                {[['Security', 92], ['Code Quality', 78], ['Performance', 85]].map(([cat, score]) => (
                  <div key={cat} className="flex items-center gap-3">
                    <span className="text-xs text-zinc-500 w-20">{cat}</span>
                    <div className="flex-1 progress-bar">
                      <div className="progress-fill bg-violet-500" style={{ width: `${score}%` }} />
                    </div>
                    <span className="text-xs text-zinc-400">{score}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-24 px-6 border-y border-zinc-800/60">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
              Up and running in <span className="text-gradient">3 steps</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-8 left-[calc(33%+24px)] right-[calc(33%+24px)] h-px bg-gradient-to-r from-violet-600/50 to-violet-600/50" />
            
            {STEPS.map(({ num, title, desc }) => (
              <div key={num} className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center mx-auto mb-4 font-bold text-xl shadow-glow">
                  {num}
                </div>
                <h3 className="font-semibold text-zinc-100 mb-2">{title}</h3>
                <p className="text-zinc-400 text-sm">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">
              Loved by <span className="text-gradient">developers</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map(({ quote, name, role, initial }) => (
              <div key={name} className="card glass-hover">
                <div className="flex gap-0.5 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-zinc-300 text-sm leading-relaxed mb-6">"{quote}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center text-sm font-bold">
                    {initial}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">{name}</p>
                    <p className="text-xs text-zinc-500">{role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6">
        <div className="max-w-2xl mx-auto text-center">
          <div className="card p-12 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-violet-600/10 to-purple-700/5 pointer-events-none" />
            <Sparkles className="w-10 h-10 text-violet-400 mx-auto mb-4" />
            <h2 className="text-3xl font-display font-bold mb-4">Ready to level up?</h2>
            <p className="text-zinc-400 mb-8">Join thousands of developers using Aura to build better resumes and write better code.</p>
            <Link to="/signup" className="btn btn-primary btn-xl gap-2 shadow-glow mx-auto">
              Start for free <ChevronRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800/60 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-zinc-500">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span className="font-semibold text-zinc-400">Aura</span>
            <span>© 2025</span>
          </div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-zinc-300 transition-colors">Terms</a>
            <a href="#" className="hover:text-zinc-300 transition-colors">Privacy</a>
            <a href="#" className="hover:text-zinc-300 transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
