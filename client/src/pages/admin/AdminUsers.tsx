import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import { formatDistanceToNow } from 'date-fns'
import { Search, Ban, CheckCircle2, Shield, User as UserIcon, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'

export default function AdminUsers() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [banModal, setBanModal] = useState<{ userId: string; userName: string } | null>(null)
  const [banReason, setBanReason] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', { search, roleFilter, statusFilter, page }],
    queryFn: () => adminApi.getUsers({
      search: search || undefined,
      role: roleFilter !== 'all' ? roleFilter : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      page,
    }),
  })

  const users = (data as any)?.users || []
  const total = (data as any)?.total || 0

  const { mutate: banUser, isPending: banning } = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.banUser(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      setBanModal(null); setBanReason('')
      toast.success('User banned')
    },
    onError: () => toast.error('Failed to ban user'),
  })

  const { mutate: unbanUser } = useMutation({
    mutationFn: adminApi.unbanUser,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('User unbanned') },
  })

  const { mutate: changeRole } = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => adminApi.changeRole(id, role),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('Role updated') },
  })

  return (
    <AppLayout>
      <div className="p-8 max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-zinc-100 mb-8">User Management</h1>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input className="input pl-9" placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input w-auto" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
            <option value="all">All roles</option>
            <option value="USER">User</option>
            <option value="ADMIN">Admin</option>
          </select>
          <select className="input w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="all">All status</option>
            <option value="active">Active</option>
            <option value="banned">Banned</option>
          </select>
        </div>

        {/* Table */}
        <div className="card p-0 overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Joined</th>
                <th>Role</th>
                <th>Reviews</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6}><div className="py-8 text-center text-zinc-600">Loading...</div></td></tr>
              ) : users.map((u: any) => (
                <tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                        {u.name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-zinc-200 font-medium text-sm">{u.name}</p>
                        <p className="text-zinc-600 text-xs">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-zinc-500 text-xs">{formatDistanceToNow(new Date(u.createdAt), { addSuffix: true })}</td>
                  <td>
                    <select
                      value={u.role}
                      onChange={e => changeRole({ id: u.id, role: e.target.value })}
                      className="text-xs bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-300"
                    >
                      <option value="USER">USER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td className="text-zinc-400 text-sm">{u._count?.codeReviews || 0}</td>
                  <td>
                    {u.isBanned
                      ? <span className="badge badge-red">Banned</span>
                      : <span className="badge badge-green">Active</span>
                    }
                  </td>
                  <td>
                    <div className="flex gap-1">
                      {u.isBanned ? (
                        <button onClick={() => unbanUser(u.id)} className="btn btn-ghost btn-sm gap-1 text-green-400">
                          <CheckCircle2 className="w-3.5 h-3.5"/>Unban
                        </button>
                      ) : (
                        <button onClick={() => setBanModal({ userId: u.id, userName: u.name })} className="btn btn-ghost btn-sm gap-1 text-red-400">
                          <Ban className="w-3.5 h-3.5"/>Ban
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Ban Modal */}
        {banModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setBanModal(null)}>
            <div className="card max-w-md w-full animate-scale-in" onClick={e => e.stopPropagation()}>
              <h3 className="font-semibold text-zinc-100 mb-1">Ban {banModal.userName}</h3>
              <p className="text-zinc-500 text-sm mb-4">This will immediately revoke their access and send a ban notification email.</p>
              <div>
                <label className="label">Reason for ban</label>
                <textarea className="input resize-none" rows={3} value={banReason} onChange={e => setBanReason(e.target.value)} placeholder="Violation of terms, spam, etc." />
              </div>
              <div className="flex gap-2 mt-4">
                <button onClick={() => setBanModal(null)} className="btn btn-secondary btn-sm flex-1">Cancel</button>
                <button
                  onClick={() => banUser({ id: banModal.userId, reason: banReason })}
                  disabled={!banReason || banning}
                  className="btn btn-danger btn-sm flex-1 gap-1"
                >
                  {banning ? <RefreshCw className="w-3.5 h-3.5 animate-spin"/> : <Ban className="w-3.5 h-3.5"/>}
                  Confirm Ban
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
