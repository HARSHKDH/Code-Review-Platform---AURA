import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { FileText, Code2, BarChart3, Wrench, ArrowRight, Clock, TrendingUp } from 'lucide-react'
import AppLayout from '../components/layout/AppLayout'
import { dashboardApi } from '../api'
import { useAuthStore } from '../store/authStore'
import { formatDistanceToNow } from 'date-fns'

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) return <span className="badge badge-zinc">—</span>
  if (score >= 80) return <span className="badge badge-green">{score}</span>
  if (score >= 60) return <span className="badge badge-amber">{score}</span>
  return <span className="badge badge-red">{score}</span>
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    COMPLETE: 'badge-green',
    QUEUED: 'badge-zinc',
    PROCESSING: 'badge-violet',
    FAILED: 'badge-red',
  }
  return <span className={`badge ${map[status] || 'badge-zinc'}`}>{status}</span>
}

function StatCard({ icon: Icon, label, value, gradient }: {
  icon: any; label: string; value: string | number | null; gradient: string
}) {
  return (
    <div className="card glass-hover">
      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center mb-4`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <p className="text-3xl font-bold text-zinc-100 mb-1">{value ?? '—'}</p>
      <p className="text-sm text-zinc-500">{label}</p>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="card">
      <div className="skeleton w-10 h-10 rounded-xl mb-4" />
      <div className="skeleton h-8 w-16 mb-1 rounded-lg" />
      <div className="skeleton h-4 w-24 rounded" />
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuthStore()
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.get,
  })

  const stats = (data as any)?.stats
  const recentReviews = (data as any)?.recentReviews || []

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <AppLayout>
      <div className="p-8 max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-zinc-100">
            {greeting}, <span className="text-gradient">{user?.name?.split(' ')[0]}</span> 👋
          </h1>
          <p className="text-zinc-500 mt-1">Here's what's happening with your projects</p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {isLoading ? (
            [...Array(4)].map((_, i) => <SkeletonCard key={i} />)
          ) : (
            <>
              <StatCard icon={FileText} label="Resumes Created" value={stats?.resumeCount ?? 0} gradient="from-violet-600 to-purple-700" />
              <StatCard icon={Code2} label="Code Reviews" value={stats?.reviewCount ?? 0} gradient="from-blue-600 to-cyan-700" />
              <StatCard icon={BarChart3} label="Avg Review Score" value={stats?.averageScore ? `${stats.averageScore}/100` : null} gradient="from-amber-500 to-orange-600" />
              <StatCard icon={Wrench} label="Issues Fixed" value={stats?.fixedIssues ?? 0} gradient="from-green-600 to-emerald-700" />
            </>
          )}
        </div>

        {/* Recent Reviews + Quick Actions */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent Reviews */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-zinc-100">Recent Reviews</h2>
              <Link to="/history" className="text-sm text-violet-400 hover:text-violet-300 flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {isLoading ? (
              <div className="card space-y-4">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="skeleton h-4 flex-1 rounded" />
                    <div className="skeleton h-5 w-12 rounded-full" />
                    <div className="skeleton h-5 w-10 rounded-full" />
                  </div>
                ))}
              </div>
            ) : recentReviews.length > 0 ? (
              <div className="card p-0 overflow-hidden">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Date</th>
                      <th>Score</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentReviews.map((r: any) => (
                      <tr key={r.id}>
                        <td>
                          <Link to={`/review/${r.id}`} className="text-zinc-100 hover:text-violet-400 font-medium transition-colors">
                            {r.title}
                          </Link>
                        </td>
                        <td>
                          <span className="flex items-center gap-1 text-zinc-500">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}
                          </span>
                        </td>
                        <td><ScoreBadge score={r.overallScore} /></td>
                        <td><StatusBadge status={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card text-center py-12">
                <Code2 className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
                <p className="text-zinc-500 text-sm">No reviews yet</p>
                <Link to="/analyze" className="btn btn-primary btn-sm mt-4">Analyze your first project</Link>
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="space-y-4">
            <h2 className="font-semibold text-zinc-100 mb-4">Quick Actions</h2>

            <Link to="/resume/new" className="card glass-hover block group">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center flex-shrink-0 shadow-glow-sm group-hover:scale-105 transition-transform">
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-zinc-100 mb-1">Build a resume</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">Upload your existing resume or start from scratch with AI-powered templates</p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-violet-400 group-hover:translate-x-1 transition-all flex-shrink-0 mt-1" />
              </div>
            </Link>

            <Link to="/analyze" className="card glass-hover block group">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-glow-gold group-hover:scale-105 transition-transform">
                  <Code2 className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-zinc-100 mb-1">Analyze my code</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">Submit a ZIP file and get a detailed security and quality report</p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-amber-400 group-hover:translate-x-1 transition-all flex-shrink-0 mt-1" />
              </div>
            </Link>

            <Link to="/history" className="card glass-hover block group">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-700 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-zinc-100 mb-1">Review history</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">Track your score improvements across all submissions</p>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-blue-400 group-hover:translate-x-1 transition-all flex-shrink-0 mt-1" />
              </div>
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
