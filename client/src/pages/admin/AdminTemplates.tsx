import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import { Plus, Edit2, CheckCircle2, X } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'

export default function AdminTemplates() {
  const queryClient = useQueryClient()
  const [modal, setModal] = useState(false)
  const [editTemplate, setEditTemplate] = useState<any>(null)
  const [form, setForm] = useState({ name: '', description: '', previewUrl: '', htmlTemplate: '' })

  const { data } = useQuery({
    queryKey: ['admin-templates'],
    queryFn: adminApi.getTemplates,
  })

  const templates = (data as any)?.templates || []

  const { mutate: create } = useMutation({
    mutationFn: (d: object) => adminApi.createTemplate(d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-templates'] }); setModal(false); toast.success('Template created') },
  })

  const { mutate: update } = useMutation({
    mutationFn: ({ id, ...d }: any) => adminApi.updateTemplate(id, d),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-templates'] }); setEditTemplate(null); toast.success('Template updated') },
  })

  function openEdit(t: any) {
    setEditTemplate(t)
    setForm({ name: t.name, description: t.description, previewUrl: t.previewUrl, htmlTemplate: t.htmlTemplate })
  }

  function handleSubmit() {
    if (editTemplate) update({ id: editTemplate.id, ...form })
    else create(form)
  }

  return (
    <AppLayout>
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold text-zinc-100">Resume Templates</h1>
          <button onClick={() => { setModal(true); setForm({ name:'',description:'',previewUrl:'',htmlTemplate:'' }) }} className="btn btn-primary btn-sm gap-1">
            <Plus className="w-4 h-4"/>New Template
          </button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((t: any) => (
            <div key={t.id} className="card glass-hover">
              <div className={clsx('h-24 rounded-xl mb-4 flex items-center justify-center text-2xl font-bold text-white/30', t.isActive ? 'bg-gradient-to-br from-violet-700 to-purple-800' : 'bg-zinc-800')}>
                {t.name[0]}
              </div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-zinc-100">{t.name}</h3>
                <span className={clsx('badge', t.isActive ? 'badge-green' : 'badge-zinc')}>{t.isActive ? 'Active' : 'Inactive'}</span>
              </div>
              <p className="text-zinc-500 text-xs mb-4">{t.description}</p>
              <div className="flex gap-2">
                <button onClick={() => openEdit(t)} className="btn btn-ghost btn-sm flex-1 gap-1"><Edit2 className="w-3.5 h-3.5"/>Edit</button>
                <button onClick={() => update({ id: t.id, isActive: !t.isActive })} className="btn btn-ghost btn-sm flex-1 gap-1">
                  {t.isActive ? <><X className="w-3.5 h-3.5"/>Disable</> : <><CheckCircle2 className="w-3.5 h-3.5"/>Enable</>}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Modal */}
        {(modal || editTemplate) && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => { setModal(false); setEditTemplate(null) }}>
            <div className="card max-w-2xl w-full max-h-[80vh] overflow-y-auto animate-scale-in" onClick={e => e.stopPropagation()}>
              <h3 className="font-semibold text-zinc-100 mb-4">{editTemplate ? 'Edit Template' : 'New Template'}</h3>
              <div className="space-y-4">
                <div><label className="label">Name</label><input className="input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} /></div>
                <div><label className="label">Description</label><input className="input" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} /></div>
                <div><label className="label">Preview URL</label><input className="input" value={form.previewUrl} onChange={e=>setForm(f=>({...f,previewUrl:e.target.value}))} /></div>
                <div><label className="label">HTML Template</label><textarea className="input resize-none font-mono text-xs" rows={8} value={form.htmlTemplate} onChange={e=>setForm(f=>({...f,htmlTemplate:e.target.value}))} /></div>
              </div>
              <div className="flex gap-2 mt-4">
                <button onClick={() => { setModal(false); setEditTemplate(null) }} className="btn btn-secondary btn-sm flex-1">Cancel</button>
                <button onClick={handleSubmit} disabled={!form.name} className="btn btn-primary btn-sm flex-1">
                  {editTemplate ? 'Save changes' : 'Create template'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
