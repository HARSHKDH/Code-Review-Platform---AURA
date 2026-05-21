import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationApi } from '../api'
import AppLayout from '../components/layout/AppLayout'
import { formatDistanceToNow } from 'date-fns'
import { Bell, CheckCheck, Code2, FileText, Sparkles, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'

function NotifIcon({ type }: { type: string }) {
  if (type === 'review_complete') return <Code2 className="w-4 h-4 text-green-400" />
  if (type === 'review_failed') return <Code2 className="w-4 h-4 text-red-400" />
  if (type === 'welcome') return <Sparkles className="w-4 h-4 text-violet-400" />
  return <Bell className="w-4 h-4 text-zinc-400" />
}

export default function NotificationsPage() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.list({ limit: '50' }),
  })

  const { mutate: markAllRead } = useMutation({
    mutationFn: notificationApi.markAllRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const { mutate: markRead } = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const notifications = (data as any)?.notifications || []
  const unread = notifications.filter((n: any) => !n.isRead).length

  function getLink(n: any): string {
    const meta = n.metadata || {}
    if (n.type === 'review_complete' || n.type === 'review_failed') return `/review/${meta.reviewId}`
    return '/dashboard'
  }

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100">Notifications</h1>
            {unread > 0 && <p className="text-zinc-500 text-sm">{unread} unread</p>}
          </div>
          {unread > 0 && (
            <button onClick={() => markAllRead()} className="btn btn-secondary btn-sm gap-1.5">
              <CheckCheck className="w-4 h-4" /> Mark all read
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <div key={i} className="card"><div className="skeleton h-16 rounded-xl" /></div>)}
          </div>
        ) : notifications.length === 0 ? (
          <div className="card text-center py-16">
            <Bell className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No notifications yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((n: any) => (
              <div
                key={n.id}
                onClick={() => !n.isRead && markRead(n.id)}
                className={clsx(
                  'card cursor-pointer transition-all duration-150',
                  !n.isRead ? 'border-l-4 border-l-violet-500' : 'opacity-70'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-zinc-800 flex items-center justify-center flex-shrink-0">
                    <NotifIcon type={n.type} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={clsx('text-sm font-medium', n.isRead ? 'text-zinc-400' : 'text-zinc-100')}>{n.title}</p>
                      <Link to={getLink(n)} className="btn-ghost p-1 text-zinc-600 hover:text-violet-400 flex-shrink-0">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">{n.body}</p>
                    <p className="text-xs text-zinc-700 mt-1">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  )
}
