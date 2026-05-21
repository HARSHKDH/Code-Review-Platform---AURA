import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import { Link } from 'react-router-dom'
import { Users, Code2, BarChart3, Shield, ArrowRight } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function AdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: adminApi.getStats,
  })

  const stats = (data as any)?.stats || {}
  const latest = (data as any)?.latestReviews || []

  return (
    <AppLayout>
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-5 h-5 text-violet-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-violet-400">Admin</span>
            </div>
            <h1 className="text-2xl font-bold text-zinc-100">Platform Dashboard</h1>
          </div>
          <div className="flex gap-2">
            <Link to="/admin/users" className="btn btn-secondary btn-sm gap-1"><Users className="w-4 h-4"/>Manage Users</Link>
            <Link to="/admin/reviews" className="btn btn-secondary btn-sm gap-1"><Code2 className="w-4 h-4"/>All Reviews</Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { icon: Users, label: 'Total Users', value: stats.totalUsers, color: 'from-violet-600 to-purple-700' },
            { icon: Code2, label: 'Reviews Today', value: stats.reviewsToday, color: 'from-blue-600 to-cyan-700' },
            { icon: BarChart3, label: 'Total Reviews', value: stats.totalReviews, color: 'from-amber-500 to-orange-600' },
            { icon: Shield, label: 'Uptime', value: '99.9%', color: 'from-green-600 to-emerald-700' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="card">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-4`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <p className="text-3xl font-bold text-zinc-100 mb-1">{isLoading ? '—' : value}</p>
              <p className="text-sm text-zinc-500">{label}</p>
            </div>
          ))}
        </div>

        {/* Latest Reviews */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-zinc-100">Latest Reviews</h2>
            <Link to="/admin/reviews" className="text-sm text-violet-400 hover:text-violet-300 flex items-center gap-1">View all <ArrowRight className="w-3 h-3"/></Link>
          </div>
          <div className="card p-0 overflow-hidden">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Project</th>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((r: any) => (
                  <tr key={r.id}>
                    <td>
                      <div>
                        <p className="text-zinc-300 font-medium text-xs">{r.user?.name}</p>
                        <p className="text-zinc-600 text-xs">{r.user?.email}</p>
                      </div>
                    </td>
                    <td className="text-zinc-300">{r.title}</td>
                    <td className="text-zinc-500 text-xs">{formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</td>
                    <td>
                      {r.overallScore !== null ? (
                        <span className={`badge ${r.overallScore>=80?'badge-green':r.overallScore>=60?'badge-amber':'badge-red'}`}>{r.overallScore}</span>
                      ) : <span className="text-zinc-600 text-xs">—</span>}
                    </td>
                    <td>
                      <span className={`badge ${r.status==='COMPLETE'?'badge-green':r.status==='FAILED'?'badge-red':'badge-zinc'}`}>{r.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
