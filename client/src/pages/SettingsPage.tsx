import { useState } from 'react'
import { useAuthStore } from '../store/authStore'
import AppLayout from '../components/layout/AppLayout'

import { api } from '../api/axios'
import { toast } from 'sonner'
import { User, Shield, Bell, AlertTriangle, Eye, EyeOff, RefreshCw } from 'lucide-react'
import clsx from 'clsx'

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'danger', label: 'Danger Zone', icon: AlertTriangle },
]

export default function SettingsPage() {
  const { user, setUser } = useAuthStore()
  const [activeTab, setActiveTab] = useState('profile')
  const [name, setName] = useState(user?.name || '')
  const [profileLoading, setProfileLoading] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [pwLoading, setPwLoading] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [emailOnReview, setEmailOnReview] = useState(true)
  const [emailAnnounce, setEmailAnnounce] = useState(false)

  async function handleSaveProfile() {
    setProfileLoading(true)
    try {
      const { data } = await api.patch('/auth/me', { name })
      setUser(data.user)
      toast.success('Profile updated')
    } catch { toast.error('Failed to update profile') }
    finally { setProfileLoading(false) }
  }

  async function handleChangePassword() {
    if (newPw !== confirmPw) { toast.error("Passwords don't match"); return }
    setPwLoading(true)
    try {
      await api.patch('/auth/change-password', { currentPassword: currentPw, newPassword: newPw })
      setCurrentPw(''); setNewPw(''); setConfirmPw('')
      toast.success('Password changed')
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed') }
    finally { setPwLoading(false) }
  }

  async function handleDeleteAccount() {
    if (deleteConfirm !== 'DELETE') { toast.error('Type DELETE to confirm'); return }
    try {
      await api.delete('/auth/me')
      useAuthStore.getState().logout()
      window.location.href = '/'
    } catch { toast.error('Failed to delete account') }
  }

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-bold text-zinc-100 mb-8">Settings</h1>

        {/* Tabs */}
        <div className="flex gap-1 mb-8 bg-zinc-900 rounded-xl p-1 border border-zinc-800">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={clsx(
                'flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                activeTab === id ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="card space-y-5">
            <h2 className="font-semibold text-zinc-100">Profile Information</h2>

            {/* Avatar placeholder */}
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center text-2xl font-bold text-white">
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm text-zinc-300 font-medium">{user?.name}</p>
                <p className="text-xs text-zinc-500">{user?.email}</p>
              </div>
            </div>

            <div>
              <label className="label">Full name</label>
              <input className="input" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" value={user?.email} disabled />
              <p className="text-xs text-zinc-600 mt-1">Email changes require re-verification</p>
            </div>
            <button onClick={handleSaveProfile} disabled={profileLoading} className="btn btn-primary btn-md gap-2">
              {profileLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : null} Save changes
            </button>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="card space-y-5">
            <h2 className="font-semibold text-zinc-100">Change Password</h2>
            <div>
              <label className="label">Current password</label>
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} className="input pr-10" value={currentPw} onChange={e => setCurrentPw(e.target.value)} />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="label">New password</label>
              <input type="password" className="input" value={newPw} onChange={e => setNewPw(e.target.value)} />
            </div>
            <div>
              <label className="label">Confirm new password</label>
              <input type="password" className="input" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} />
            </div>
            <button onClick={handleChangePassword} disabled={pwLoading || !currentPw || !newPw} className="btn btn-primary btn-md">
              {pwLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : null} Update password
            </button>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <div className="card space-y-4">
            <h2 className="font-semibold text-zinc-100">Email Notifications</h2>
            {[
              { label: 'Email me when code review is complete', value: emailOnReview, set: setEmailOnReview },
              { label: 'Email me for platform announcements', value: emailAnnounce, set: setEmailAnnounce },
            ].map(({ label, value, set }) => (
              <label key={label} className="flex items-center justify-between py-3 border-b border-zinc-800 cursor-pointer">
                <span className="text-sm text-zinc-300">{label}</span>
                <button
                  onClick={() => set(!value)}
                  className={clsx('relative w-11 h-6 rounded-full transition-colors duration-200', value ? 'bg-violet-600' : 'bg-zinc-700')}
                >
                  <div className={clsx('absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200', value ? 'translate-x-5' : 'translate-x-0.5')} />
                </button>
              </label>
            ))}
            <button onClick={() => toast.success('Preferences saved')} className="btn btn-primary btn-sm mt-2">Save preferences</button>
          </div>
        )}

        {/* Danger Zone Tab */}
        {activeTab === 'danger' && (
          <div className="card border border-red-500/20">
            <div className="flex items-start gap-3 mb-6">
              <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <h2 className="font-semibold text-red-400">Danger Zone</h2>
                <p className="text-zinc-500 text-sm mt-1">These actions are irreversible. Please proceed with caution.</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label text-red-400">Type <strong>DELETE</strong> to confirm account deletion</label>
                <input className="input input-error" value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)} placeholder="Type DELETE" />
              </div>
              <button onClick={handleDeleteAccount} disabled={deleteConfirm !== 'DELETE'} className="btn btn-danger btn-md">
                Delete my account permanently
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
