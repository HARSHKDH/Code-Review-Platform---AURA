import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import { formatDistanceToNow } from 'date-fns'
import { Trash2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

export default function AdminReviews() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-reviews', page],
    queryFn: () => adminApi.getAllReviews({ page }),
  })

  const reviews = (data as any)?.reviews || []
  const total = (data as any)?.total || 0

  const { mutate: deleteReview } = useMutation({
    mutationFn: adminApi.deleteReview,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-reviews'] }); toast.success('Review deleted') },
  })

  return (
    <AppLayout>
      <div className="p-8 max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-zinc-100 mb-8">All Code Reviews</h1>
        <p className="text-zinc-500 text-sm mb-6">Total: {total} reviews across all users</p>

        <div className="card p-0 overflow-hidden">
          <table className="data-table">
            <thead>
              <tr><th>User</th><th>Project</th><th>Date</th><th>Score</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6}><div className="py-8 text-center text-zinc-600">Loading...</div></td></tr>
              ) : reviews.map((r: any) => (
                <tr key={r.id}>
                  <td><div><p className="text-zinc-300 text-sm font-medium">{r.user?.name}</p><p className="text-zinc-600 text-xs">{r.user?.email}</p></div></td>
                  <td className="text-zinc-300">{r.title}</td>
                  <td className="text-zinc-500 text-xs">{formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}</td>
                  <td>{r.overallScore!==null?<span className={`badge ${r.overallScore>=80?'badge-green':r.overallScore>=60?'badge-amber':'badge-red'}`}>{r.overallScore}</span>:<span className="text-zinc-600">—</span>}</td>
                  <td><span className={`badge ${r.status==='COMPLETE'?'badge-green':r.status==='FAILED'?'badge-red':'badge-zinc'}`}>{r.status}</span></td>
                  <td>
                    <button onClick={() => { if(confirm('Delete this review?')) deleteReview(r.id) }} className="btn btn-ghost p-1.5 text-red-400">
                      <Trash2 className="w-4 h-4"/>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {total > 20 && (
          <div className="flex justify-center gap-2 mt-4">
            <button onClick={() => setPage(p=>Math.max(1,p-1))} disabled={page===1} className="btn btn-ghost btn-sm">Previous</button>
            <span className="text-zinc-500 text-sm self-center">Page {page}</span>
            <button onClick={() => setPage(p=>p+1)} disabled={reviews.length<20} className="btn btn-ghost btn-sm">Next</button>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
