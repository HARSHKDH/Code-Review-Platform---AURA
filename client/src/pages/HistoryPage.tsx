import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { reviewApi } from '../api'
import AppLayout from '../components/layout/AppLayout'
import { formatDistanceToNow } from 'date-fns'
import { Search, ExternalLink, History, TrendingUp, TrendingDown } from 'lucide-react'
import clsx from 'clsx'

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span className="badge badge-zinc">—</span>
  if (score >= 80) return <span className="badge badge-green">{score}</span>
  if (score >= 60) return <span className="badge badge-amber">{score}</span>
  return <span className="badge badge-red">{score}</span>
}

function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = { COMPLETE: 'badge-green', QUEUED: 'badge-zinc', PROCESSING: 'badge-violet', FAILED: 'badge-red' }
  return <span className={`badge ${cls[status]||'badge-zinc'}`}>{status}</span>
}

export default function HistoryPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['reviews', { search, status, dateRange, page }],
    queryFn: () => reviewApi.list({ search, status: status === 'all' ? undefined : status, dateRange: dateRange === 'all' ? undefined : dateRange, page }),
  })

  const reviews = (data as any)?.reviews || []
  const total = (data as any)?.total || 0

  return (
    <AppLayout>
      <div className="p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-zinc-100 mb-1">Review History</h1>
          <p className="text-zinc-500">Track all your code review submissions and scores</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input pl-9" placeholder="Search by project name..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input w-auto" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="all">All status</option>
            <option value="COMPLETE">Complete</option>
            <option value="PROCESSING">Processing</option>
            <option value="QUEUED">Queued</option>
            <option value="FAILED">Failed</option>
          </select>
          <select className="input w-auto" value={dateRange} onChange={e => setDateRange(e.target.value)}>
            <option value="all">All time</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 3 months</option>
          </select>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="card space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex gap-4">
                <div className="skeleton h-4 flex-1 rounded" />
                <div className="skeleton h-4 w-24 rounded" />
                <div className="skeleton h-5 w-16 rounded-full" />
                <div className="skeleton h-5 w-12 rounded-full" />
              </div>
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="card text-center py-16">
            <History className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-400 font-medium mb-1">No reviews yet</p>
            <p className="text-zinc-600 text-sm mb-6">Analyze your first project to see results here</p>
            <Link to="/analyze" className="btn btn-primary btn-sm">Analyze my code</Link>
          </div>
        ) : (
          <div className="card p-0 overflow-hidden">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Issues</th>
                  <th>Fixed</th>
                  <th>Δ Score</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r: any) => {
                  const critical = r.findings?.filter((f: any) => f.severity === 'CRITICAL').length || 0
                  const warning = r.findings?.filter((f: any) => f.severity === 'WARNING').length || 0
                  const suggestion = r.findings?.filter((f: any) => f.severity === 'SUGGESTION').length || 0
                  const fixedCount = r.findings?.filter((f: any) => f.isFixed).length || 0
                  const totalFindings = r._count?.findings || 0
                  const prevScore = r.parentReview?.overallScore
                  const delta = r.overallScore !== null && prevScore !== null && r.overallScore !== undefined && prevScore !== undefined
                    ? r.overallScore - prevScore : null

                  return (
                    <tr key={r.id}>
                      <td>
                        <Link to={`/review/${r.id}`} className="text-zinc-100 hover:text-violet-400 font-medium transition-colors">
                          {r.title}
                        </Link>
                      </td>
                      <td className="text-zinc-500 text-xs whitespace-nowrap">
                        {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}
                      </td>
                      <td><StatusBadge status={r.status} /></td>
                      <td><ScoreBadge score={r.overallScore} /></td>
                      <td>
                        <div className="flex gap-1">
                          {critical > 0 && <span className="badge badge-red">{critical}C</span>}
                          {warning > 0 && <span className="badge badge-amber">{warning}W</span>}
                          {suggestion > 0 && <span className="badge badge-blue">{suggestion}S</span>}
                          {totalFindings === 0 && <span className="text-zinc-600 text-xs">—</span>}
                        </div>
                      </td>
                      <td>
                        {totalFindings > 0 ? (
                          <span className={clsx('text-sm font-medium', fixedCount === totalFindings ? 'text-green-400' : 'text-zinc-400')}>
                            {fixedCount}/{totalFindings}
                          </span>
                        ) : <span className="text-zinc-600 text-xs">—</span>}
                      </td>
                      <td>
                        {delta !== null ? (
                          <span className={clsx('text-xs font-bold flex items-center gap-0.5', delta >= 0 ? 'text-green-400' : 'text-red-400')}>
                            {delta >= 0 ? <TrendingUp className="w-3 h-3"/> : <TrendingDown className="w-3 h-3"/>}
                            {delta >= 0 ? '+' : ''}{delta}
                          </span>
                        ) : <span className="text-zinc-700 text-xs">—</span>}
                      </td>
                      <td>
                        <Link to={`/review/${r.id}`} className="btn btn-ghost p-1.5 text-zinc-600 hover:text-violet-400">
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Pagination */}
            {total > 20 && (
              <div className="px-4 py-3 border-t border-zinc-800 flex justify-center gap-2">
                <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1} className="btn btn-ghost btn-sm">Previous</button>
                <span className="text-sm text-zinc-500 self-center">Page {page}</span>
                <button onClick={() => setPage(p => p+1)} disabled={reviews.length < 20} className="btn btn-ghost btn-sm">Next</button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
