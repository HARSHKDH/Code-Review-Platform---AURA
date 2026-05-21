import { useState, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { reviewApi } from '../api'
import AppLayout from '../components/layout/AppLayout'
import { usePolling } from '../hooks/usePolling'
import {
  ArrowLeft, CheckCircle2, Circle, Loader2, AlertTriangle, 
  MapPin, ChevronDown, ChevronUp, Download, RefreshCw,
  Filter, Search
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import clsx from 'clsx'
import { toast } from 'sonner'

// ─── Processing View ─────────────────────────────────────────────

const STEPS = [
  'Uploading file',
  'Validating ZIP structure',
  'Scanning files',
  'Security analysis',
  'Code quality check',
  'Generating report',
]

function ProcessingView({ review }: { review: any }) {
  const stepIndex = review.status === 'QUEUED' ? 2 : 3

  return (
    <div className="max-w-lg mx-auto py-16 px-6">
      <div className="card text-center">
        <Loader2 className="w-10 h-10 text-violet-400 mx-auto mb-4 animate-spin" />
        <h1 className="text-xl font-bold text-zinc-100 mb-1">Analyzing {review.title}...</h1>
        <p className="text-zinc-500 text-sm mb-8">Our AI is reviewing your codebase</p>

        <div className="text-left space-y-3 mb-8">
          {STEPS.map((step, i) => {
            const done = i < stepIndex
            const active = i === stepIndex
            return (
              <div key={step} className="flex items-center gap-3">
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                ) : active ? (
                  <div className="w-4 h-4 rounded-full border-2 border-violet-400 flex items-center justify-center flex-shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                  </div>
                ) : (
                  <Circle className="w-4 h-4 text-zinc-700 flex-shrink-0" />
                )}
                <span className={clsx('text-sm', done ? 'text-green-400' : active ? 'text-violet-300' : 'text-zinc-600')}>
                  {step}
                </span>
              </div>
            )
          })}
        </div>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-zinc-800 text-left">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-400">You can leave this page. We'll send you an email when your review is complete.</p>
        </div>
      </div>
    </div>
  )
}

// ─── Score Card ───────────────────────────────────────────────────

function ScoreRing({ score }: { score: number }) {
  const radius = 54
  const circ = 2 * Math.PI * radius
  const offset = circ - (score / 100) * circ
  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : '#ef4444'

  return (
    <div className="relative w-36 h-36 mx-auto">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 144 144">
        <circle cx="72" cy="72" r={radius} fill="none" stroke="#27272a" strokeWidth="12" />
        <circle
          cx="72" cy="72" r={radius} fill="none" stroke={color} strokeWidth="12"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold" style={{ color }}>{score}</span>
        <span className="text-xs text-zinc-500">/100</span>
      </div>
    </div>
  )
}

// ─── Finding Card ─────────────────────────────────────────────────

function FindingCard({ finding, onToggle }: { finding: any; onToggle: () => void }) {
  const [expanded, setExpanded] = useState(false)

  const borderClass: Record<string, string> = {
    CRITICAL: 'finding-critical',
    WARNING: 'finding-warning',
    SUGGESTION: 'finding-suggestion',
  }

  const badgeClass: Record<string, string> = {
    CRITICAL: 'severity-critical',
    WARNING: 'severity-warning',
    SUGGESTION: 'severity-suggestion',
  }

  return (
    <div className={clsx('card transition-all duration-200', finding.isFixed ? 'finding-fixed opacity-70' : borderClass[finding.severity])}>
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="flex flex-wrap gap-2 mb-2">
            <span className={badgeClass[finding.severity]}>{finding.severity}</span>
            <span className="badge badge-zinc">{finding.category}</span>
            {finding.isFixed && <span className="badge badge-green">✓ Fixed</span>}
          </div>
          <h3 className="font-semibold text-zinc-100 text-sm mb-1">{finding.title}</h3>
          {finding.filePath && (
            <p className="text-xs text-zinc-500 flex items-center gap-1 mb-2">
              <MapPin className="w-3 h-3" />
              {finding.filePath}{finding.lineNumber && ` · Line ${finding.lineNumber}`}
            </p>
          )}
          {!expanded && <p className="text-sm text-zinc-400 line-clamp-2">{finding.description}</p>}
        </div>
        <button onClick={() => setExpanded(!expanded)} className="btn-ghost p-1 text-zinc-600 flex-shrink-0">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 space-y-3 animate-slide-down">
          <p className="text-sm text-zinc-300 leading-relaxed">{finding.description}</p>
          <div className="rounded-xl bg-zinc-800 p-3">
            <p className="text-xs font-semibold text-zinc-400 mb-2">Suggested fix:</p>
            <p className="text-sm text-zinc-300">{finding.suggestion}</p>
          </div>
        </div>
      )}

      <div className="mt-3 flex justify-end">
        <button
          onClick={onToggle}
          className={clsx('btn btn-sm gap-1.5', finding.isFixed ? 'btn-secondary' : 'btn-ghost border border-green-500/30 text-green-400 hover:bg-green-500/10')}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {finding.isFixed ? 'Mark unfixed' : 'Mark as fixed'}
        </button>
      </div>
    </div>
  )
}

// ─── Report View ──────────────────────────────────────────────────

function ReportView({ review }: { review: any }) {
  const queryClient = useQueryClient()
  const [severityFilter, setSeverityFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')

  const { mutate: toggleFixed } = useMutation({
    mutationFn: (id: string) => reviewApi.toggleFinding(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['review', review.id] })
      queryClient.setQueryData(['review', review.id], (old: any) => ({
        ...old,
        review: {
          ...old.review,
          findings: old.review.findings.map((f: any) =>
            f.id === id ? { ...f, isFixed: !f.isFixed } : f
          )
        }
      }))
    },
  })

  const findings = review.findings || []
  const critical = findings.filter((f: any) => f.severity === 'CRITICAL')
  const warnings = findings.filter((f: any) => f.severity === 'WARNING')
  const suggestions = findings.filter((f: any) => f.severity === 'SUGGESTION')
  const fixed = findings.filter((f: any) => f.isFixed)

  const filtered = findings.filter((f: any) => {
    if (severityFilter !== 'all' && f.severity !== severityFilter) return false
    if (categoryFilter !== 'all' && f.category !== categoryFilter) return false
    if (statusFilter === 'fixed' && !f.isFixed) return false
    if (statusFilter === 'not-fixed' && f.isFixed) return false
    if (search && !f.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  async function handleExportPdf() {
    try {
      const blob = await reviewApi.exportPdf(review.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = `aura-review-${review.id}.pdf`; a.click()
      URL.revokeObjectURL(url)
    } catch { toast.error('Export failed') }
  }

  return (
    <div className="flex h-[calc(100vh-0px)]">
      {/* Sidebar filters */}
      <div className="w-72 flex-shrink-0 border-r border-zinc-800/60 overflow-y-auto p-4 space-y-5">
        <h3 className="font-semibold text-zinc-300 text-sm flex items-center gap-2"><Filter className="w-4 h-4"/>Filters</h3>

        <div>
          <p className="label">Severity</p>
          {['all','CRITICAL','WARNING','SUGGESTION'].map(v => (
            <button key={v} onClick={() => setSeverityFilter(v)}
              className={clsx('sidebar-link w-full mb-0.5 text-xs', severityFilter===v && 'sidebar-link-active')}>
              {v==='all'?'All':''}
              {v==='CRITICAL'&&<span className="w-2 h-2 rounded-full bg-red-500 mr-1"/>}
              {v==='WARNING'&&<span className="w-2 h-2 rounded-full bg-amber-500 mr-1"/>}
              {v==='SUGGESTION'&&<span className="w-2 h-2 rounded-full bg-blue-500 mr-1"/>}
              {v==='all'?'All severities':v[0]+v.slice(1).toLowerCase()}
              <span className="ml-auto text-zinc-600">
                {v==='all'?findings.length:findings.filter((f:any)=>f.severity===v).length}
              </span>
            </button>
          ))}
        </div>

        <div>
          <p className="label">Category</p>
          {['all','Security','Code Quality','Performance','Best Practices'].map(v => (
            <button key={v} onClick={() => setCategoryFilter(v)}
              className={clsx('sidebar-link w-full mb-0.5 text-xs', categoryFilter===v && 'sidebar-link-active')}>
              {v==='all'?'All categories':v}
              <span className="ml-auto text-zinc-600">
                {v==='all'?findings.length:findings.filter((f:any)=>f.category===v).length}
              </span>
            </button>
          ))}
        </div>

        <div>
          <p className="label">Status</p>
          {[{v:'all',l:'All'},  {v:'not-fixed',l:'Not fixed'}, {v:'fixed',l:'Fixed'}].map(({v,l}) => (
            <button key={v} onClick={() => setStatusFilter(v)}
              className={clsx('sidebar-link w-full mb-0.5 text-xs', statusFilter===v && 'sidebar-link-active')}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link to="/history" className="btn btn-ghost btn-sm gap-1"><ArrowLeft className="w-4 h-4"/>History</Link>
            <div>
              <h1 className="font-bold text-zinc-100 text-lg">{review.title}</h1>
              <p className="text-zinc-500 text-xs">{formatDistanceToNow(new Date(review.createdAt), { addSuffix: true })}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleExportPdf} className="btn btn-secondary btn-sm gap-1"><Download className="w-4 h-4"/>Export PDF</button>
          </div>
        </div>

        {/* Score Card */}
        <div className="card mb-6">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="text-center">
              <ScoreRing score={review.overallScore || 0} />
              <p className="text-sm text-zinc-500 mt-2">Overall Score</p>
              {review.parentReview && (
                <p className={clsx('text-xs font-bold mt-1', (review.overallScore||0) > (review.parentReview.overallScore||0) ? 'text-green-400' : 'text-red-400')}>
                  {(review.overallScore||0) > (review.parentReview.overallScore||0) ? '↑' : '↓'}
                  {Math.abs((review.overallScore||0) - (review.parentReview.overallScore||0))} pts vs prev
                </p>
              )}
            </div>
            <div className="flex-1 space-y-3">
              {review.summary && <p className="text-zinc-400 text-sm leading-relaxed">{review.summary}</p>}
              <div className="flex flex-wrap gap-3">
                {critical.length>0&&<span className="badge badge-red">{critical.length} critical</span>}
                {warnings.length>0&&<span className="badge badge-amber">{warnings.length} warnings</span>}
                {suggestions.length>0&&<span className="badge badge-blue">{suggestions.length} suggestions</span>}
                {fixed.length>0&&<span className="badge badge-green">{fixed.length}/{findings.length} fixed</span>}
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input className="input pl-9" placeholder="Search findings..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {/* Findings */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-zinc-600">No findings match your filters</div>
          ) : (
            filtered.map((f: any) => (
              <FindingCard key={f.id} finding={f} onToggle={() => toggleFixed(f.id)} />
            ))
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['review', id],
    queryFn: () => reviewApi.get(id!),
    enabled: !!id,
  })

  const review = (data as any)?.review
  const isActive = review?.status === 'QUEUED' || review?.status === 'PROCESSING'

  const pollStatus = useCallback(async () => {
    if (!id || !isActive) return
    try {
      const statusData = await reviewApi.getStatus(id)
      if (statusData.status === 'COMPLETE' || statusData.status === 'FAILED') {
        queryClient.invalidateQueries({ queryKey: ['review', id] })
      }
    } catch {}
  }, [id, isActive, queryClient])

  usePolling(pollStatus, 3000, isActive)

  if (isLoading) return (
    <AppLayout>
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      </div>
    </AppLayout>
  )

  if (!review) return (
    <AppLayout>
      <div className="text-center py-20 text-zinc-500">Review not found</div>
    </AppLayout>
  )

  return (
    <AppLayout className="!overflow-hidden !h-screen flex flex-col">
      {isActive || review.status === 'FAILED' ? (
        review.status === 'FAILED' ? (
          <div className="max-w-lg mx-auto py-16 px-6 text-center">
            <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-zinc-100 mb-2">Review failed</h1>
            <p className="text-zinc-500 text-sm mb-6">We couldn't process this project. Please try re-uploading.</p>
            <Link to="/analyze" className="btn btn-primary btn-md gap-2"><RefreshCw className="w-4 h-4"/>Try again</Link>
          </div>
        ) : (
          <ProcessingView review={review} />
        )
      ) : (
        <ReportView review={review} />
      )}
    </AppLayout>
  )
}
