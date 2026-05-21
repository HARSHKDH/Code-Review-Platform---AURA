import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { resumeApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import { Plus, Trash2, ChevronRight, ChevronLeft, CheckCircle2, X, Eye, Activity, MessageSquare, Send, Bot, User } from 'lucide-react'
import { toast } from 'sonner'
import { useDebounce } from '../../hooks/useDebounce'

// ─── Section components ──────────────────────────────────────────

function TagInput({ value, onChange, placeholder }: {
  value: string[]; onChange: (v: string[]) => void; placeholder?: string
}) {
  const [input, setInput] = useState('')

  function add(tag: string) {
    const t = tag.trim()
    if (t && !value.includes(t)) onChange([...value, t])
    setInput('')
  }

  function remove(tag: string) { onChange(value.filter(t => t !== tag)) }

  return (
    <div className="min-h-[42px] w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 flex flex-wrap gap-1.5 cursor-text" onClick={() => {}}>
      {value.map(t => (
        <span key={t} className="chip">
          {t}
          <button onClick={() => remove(t)} type="button" className="hover:text-red-400"><X className="w-3 h-3" /></button>
        </span>
      ))}
      <input
        className="flex-1 min-w-[80px] bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 outline-none"
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input) }
          if (e.key === 'Backspace' && !input && value.length) remove(value[value.length - 1])
        }}
        placeholder={value.length === 0 ? placeholder : ''}
      />
    </div>
  )
}

const SECTION_ORDER = [
  'personalInfo', 'experience', 'education', 'skills',
  'projects', 'certifications', 'languages', 'volunteering', 'awards', 'publications'
]

const SECTION_LABELS: Record<string, string> = {
  personalInfo: 'Personal Information', experience: 'Work Experience',
  education: 'Education', skills: 'Skills', projects: 'Projects',
  certifications: 'Certifications', languages: 'Languages',
  volunteering: 'Volunteering', awards: 'Awards', publications: 'Publications',
}

const DEGREES = ["Bachelor's", "Master's", "PhD", "Associate's", "Certificate", "Other"]
const PROFICIENCY = ['Native', 'Fluent', 'Advanced', 'Intermediate', 'Basic']

function FormSection({ section, data, onChange }: { section: string; data: any; onChange: (v: any) => void }) {
  if (section === 'personalInfo') {
    const p = data || {}
    const set = (k: string, v: string) => onChange({ ...p, [k]: v })
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Full Name</label><input className="input" value={p.name||''} onChange={e=>set('name',e.target.value)} placeholder="John Doe" /></div>
          <div><label className="label">Job Title</label><input className="input" value={p.jobTitle||''} onChange={e=>set('jobTitle',e.target.value)} placeholder="Senior Engineer" /></div>
          <div><label className="label">Email</label><input className="input" type="email" value={p.email||''} onChange={e=>set('email',e.target.value)} /></div>
          <div><label className="label">Phone</label><input className="input" value={p.phone||''} onChange={e=>set('phone',e.target.value)} /></div>
          <div><label className="label">Location</label><input className="input" value={p.location||''} onChange={e=>set('location',e.target.value)} /></div>
          <div><label className="label">Website</label><input className="input" type="url" value={p.website||''} onChange={e=>set('website',e.target.value)} /></div>
          <div><label className="label">LinkedIn</label><input className="input" type="url" value={p.linkedin||''} onChange={e=>set('linkedin',e.target.value)} /></div>
          <div><label className="label">GitHub</label><input className="input" value={p.github||''} onChange={e=>set('github',e.target.value)} /></div>
        </div>
        <div>
          <label className="label">Professional Summary <span className="text-zinc-600 font-normal">({(p.summary||'').length}/500)</span></label>
          <textarea className="input resize-none" rows={4} maxLength={500} value={p.summary||''} onChange={e=>set('summary',e.target.value)} placeholder="Write a short professional summary..." />
        </div>
      </div>
    )
  }

  if (section === 'experience') {
    const items = data || []
    const update = (i: number, k: string, v: any) => { const n=[...items]; n[i]={...n[i],[k]:v}; onChange(n) }
    const add = () => onChange([...items, { company:'', role:'', startDate:'', endDate:'', isCurrent:false, location:'', bullets:[''] }])
    const remove = (i: number) => onChange(items.filter((_: any,j: number)=>j!==i))
    return (
      <div className="space-y-4">
        {items.map((item: any, i: number) => (
          <div key={i} className="glass rounded-xl p-4 space-y-3">
            <div className="flex justify-between items-start">
              <p className="text-sm font-medium text-zinc-400">Experience {i+1}</p>
              <button onClick={()=>remove(i)} className="btn-ghost p-1 text-red-400"><Trash2 className="w-4 h-4"/></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Company</label><input className="input" value={item.company||''} onChange={e=>update(i,'company',e.target.value)} /></div>
              <div><label className="label">Role</label><input className="input" value={item.role||''} onChange={e=>update(i,'role',e.target.value)} /></div>
              <div><label className="label">Start Date</label><input className="input" value={item.startDate||''} onChange={e=>update(i,'startDate',e.target.value)} placeholder="Jan 2023" /></div>
              <div>
                <label className="label">End Date</label>
                <input className="input" disabled={item.isCurrent} value={item.isCurrent?'Present':item.endDate||''} onChange={e=>update(i,'endDate',e.target.value)} placeholder="Dec 2024" />
                <label className="flex items-center gap-2 mt-1.5 cursor-pointer">
                  <input type="checkbox" checked={item.isCurrent||false} onChange={e=>update(i,'isCurrent',e.target.checked)} className="accent-violet-600" />
                  <span className="text-xs text-zinc-500">Currently working here</span>
                </label>
              </div>
            </div>
            <div>
              <label className="label">Bullet Points</label>
              <div className="space-y-2">
                {(item.bullets||['']).map((b: string, bi: number) => (
                  <div key={bi} className="flex gap-2">
                    <input className="input flex-1" value={b} onChange={e=>{ const bs=[...item.bullets]; bs[bi]=e.target.value; update(i,'bullets',bs) }} placeholder="Describe your achievement..." />
                    {item.bullets.length>1 && <button onClick={()=>{ const bs=item.bullets.filter((_:any,j:number)=>j!==bi); update(i,'bullets',bs) }} className="btn-ghost p-2 text-red-400"><X className="w-4 h-4"/></button>}
                  </div>
                ))}
                {item.bullets?.length<6 && <button onClick={()=>update(i,'bullets',[...(item.bullets||[]),''])} className="btn btn-ghost btn-sm"><Plus className="w-3 h-3"/>Add bullet</button>}
              </div>
            </div>
          </div>
        ))}
        <button onClick={add} className="btn btn-secondary btn-sm gap-1"><Plus className="w-4 h-4"/>Add experience</button>
      </div>
    )
  }

  if (section === 'education') {
    const items = data || []
    const update = (i: number, k: string, v: any) => { const n=[...items]; n[i]={...n[i],[k]:v}; onChange(n) }
    const add = () => onChange([...items, { institution:'', degree:'', field:'', startDate:'', endDate:'', gpa:'' }])
    const remove = (i: number) => onChange(items.filter((_: any,j: number)=>j!==i))
    return (
      <div className="space-y-4">
        {items.map((item: any, i: number) => (
          <div key={i} className="glass rounded-xl p-4 space-y-3">
            <div className="flex justify-between">
              <p className="text-sm font-medium text-zinc-400">Education {i+1}</p>
              <button onClick={()=>remove(i)} className="btn-ghost p-1 text-red-400"><Trash2 className="w-4 h-4"/></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="label">Institution</label><input className="input" value={item.institution||''} onChange={e=>update(i,'institution',e.target.value)} /></div>
              <div>
                <label className="label">Degree</label>
                <select className="input" value={item.degree||''} onChange={e=>update(i,'degree',e.target.value)}>
                  <option value="">Select...</option>
                  {DEGREES.map(d=><option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div><label className="label">Field of Study</label><input className="input" value={item.field||''} onChange={e=>update(i,'field',e.target.value)} /></div>
              <div><label className="label">Start Date</label><input className="input" value={item.startDate||''} onChange={e=>update(i,'startDate',e.target.value)} /></div>
              <div><label className="label">End Date</label><input className="input" value={item.endDate||''} onChange={e=>update(i,'endDate',e.target.value)} placeholder="May 2025 or In progress" /></div>
              <div><label className="label">GPA (optional)</label><input className="input" value={item.gpa||''} onChange={e=>update(i,'gpa',e.target.value)} placeholder="3.8" /></div>
            </div>
          </div>
        ))}
        <button onClick={add} className="btn btn-secondary btn-sm gap-1"><Plus className="w-4 h-4"/>Add education</button>
      </div>
    )
  }

  if (section === 'skills') {
    const items = data || []
    const update = (i: number, k: string, v: any) => { const n=[...items]; n[i]={...n[i],[k]:v}; onChange(n) }
    const add = () => onChange([...items, { category:'', items:[] }])
    const remove = (i: number) => onChange(items.filter((_: any,j: number)=>j!==i))
    return (
      <div className="space-y-4">
        {items.map((item: any, i: number) => (
          <div key={i} className="glass rounded-xl p-4 space-y-3">
            <div className="flex justify-between">
              <p className="text-sm font-medium text-zinc-400">Category {i+1}</p>
              <button onClick={()=>remove(i)} className="btn-ghost p-1 text-red-400"><Trash2 className="w-4 h-4"/></button>
            </div>
            <div><label className="label">Category name</label><input className="input" value={item.category||''} onChange={e=>update(i,'category',e.target.value)} placeholder="Programming Languages" /></div>
            <div><label className="label">Skills (press Enter to add)</label><TagInput value={item.items||[]} onChange={v=>update(i,'items',v)} placeholder="Python, JavaScript..." /></div>
          </div>
        ))}
        <button onClick={add} className="btn btn-secondary btn-sm gap-1"><Plus className="w-4 h-4"/>Add skill category</button>
      </div>
    )
  }

  if (section === 'languages') {
    const items = data || []
    const update = (i: number, k: string, v: any) => { const n=[...items]; n[i]={...n[i],[k]:v}; onChange(n) }
    const add = () => onChange([...items, { language:'', proficiency:'Intermediate' }])
    return (
      <div className="space-y-3">
        {items.map((item: any, i: number) => (
          <div key={i} className="flex gap-3 items-end">
            <div className="flex-1"><label className="label">Language</label><input className="input" value={item.language||''} onChange={e=>update(i,'language',e.target.value)} /></div>
            <div className="flex-1">
              <label className="label">Proficiency</label>
              <select className="input" value={item.proficiency||''} onChange={e=>update(i,'proficiency',e.target.value)}>
                {PROFICIENCY.map(p=><option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <button onClick={()=>onChange(items.filter((_:any,j:number)=>j!==i))} className="btn-ghost p-2 text-red-400 mb-0.5"><Trash2 className="w-4 h-4"/></button>
          </div>
        ))}
        <button onClick={add} className="btn btn-secondary btn-sm gap-1"><Plus className="w-4 h-4"/>Add language</button>
      </div>
    )
  }

  // Fallback for certifications, projects, etc.
  return (
    <div className="text-zinc-500 text-sm p-4 glass rounded-xl">
      Section editor for "{SECTION_LABELS[section] || section}" — data pre-filled from your upload.
      <pre className="mt-2 text-xs overflow-auto max-h-40">{JSON.stringify(data, null, 2)}</pre>
    </div>
  )
}

// ─── Live Preview ──────────────────────────────────────────────────

function LivePreview({ templateId, formData }: { templateId: string; formData: any }) {
  const p = formData.personalInfo || {}
  const exp = formData.experience || []
  const skills = formData.skills || []
  const headerColors: Record<string, string> = {
    minimal: '#18181b', modern: '#5b21b6', classic: '#1e3a8a', creative: '#d97706'
  }

  return (
    <div className="bg-white rounded-xl shadow-elevated overflow-auto h-full text-[10px] text-zinc-800 font-sans scale-[0.85] origin-top">
      {/* Header */}
      <div style={{ background: headerColors[templateId] || '#18181b', padding: '20px 24px', color: 'white' }}>
        <div style={{ fontSize: '18px', fontWeight: 800, marginBottom: 2 }}>{p.name || 'Your Name'}</div>
        {p.jobTitle && <div style={{ opacity: 0.8, fontSize: '11px' }}>{p.jobTitle}</div>}
        <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: '10px', opacity: 0.75, flexWrap: 'wrap' }}>
          {p.email && <span>{p.email}</span>}
          {p.phone && <span>{p.phone}</span>}
          {p.location && <span>{p.location}</span>}
          {p.linkedin && <span>{p.linkedin}</span>}
        </div>
      </div>
      {/* Body */}
      <div style={{ padding: '16px 24px' }}>
        {p.summary && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: 1.5, color: '#6b7280', fontWeight: 700, marginBottom: 4 }}>Summary</div>
            <p style={{ color: '#374151', lineHeight: 1.6 }}>{p.summary}</p>
          </div>
        )}
        {exp.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: 1.5, color: '#6b7280', fontWeight: 700, marginBottom: 6 }}>Experience</div>
            {exp.slice(0, 2).map((e: any, i: number) => (
              <div key={i} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 700 }}>{e.company}</span>
                  <span style={{ color: '#9ca3af' }}>{e.startDate}{e.endDate ? ` – ${e.isCurrent ? 'Present' : e.endDate}` : ''}</span>
                </div>
                <div style={{ color: '#4b5563', marginBottom: 2 }}>{e.role}</div>
                {e.bullets?.slice(0, 2).map((b: string, bi: number) => b && <div key={bi} style={{ color: '#6b7280', paddingLeft: 8 }}>· {b}</div>)}
              </div>
            ))}
          </div>
        )}
        {skills.length > 0 && (
          <div>
            <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: 1.5, color: '#6b7280', fontWeight: 700, marginBottom: 6 }}>Skills</div>
            {skills.slice(0, 3).map((s: any, i: number) => (
              <div key={i} style={{ marginBottom: 3 }}>
                <span style={{ fontWeight: 600 }}>{s.category}: </span>
                <span style={{ color: '#6b7280' }}>{s.items?.join(', ')}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── AI Panels ───────────────────────────────────────────────────────

function ATSPanel({ resumeId }: { resumeId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['atsScore', resumeId],
    queryFn: () => resumeApi.getATSScore(resumeId),
  })

  if (isLoading) return <div className="p-6 text-zinc-400 animate-pulse text-sm flex flex-col items-center justify-center h-full gap-3"><Activity className="w-8 h-8" />Analyzing ATS compatibility...</div>
  
  const score = data?.score;
  if (!score) return <div className="p-6 text-red-400 text-sm">Failed to load ATS score.</div>

  const passColor = score.passRate === 'High' ? 'text-green-400' : score.passRate === 'Medium' ? 'text-amber-400' : 'text-red-400'

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="card text-center py-8">
        <h3 className="text-zinc-400 text-sm font-medium mb-2">Overall ATS Score</h3>
        <div className="text-6xl font-display font-bold text-violet-400 mb-2">{score.overallScore}</div>
        <div className={`text-sm font-semibold ${passColor}`}>Pass Rate: {score.passRate}</div>
      </div>

      <div className="space-y-4">
        <h3 className="text-zinc-100 font-semibold text-sm">Category Breakdown</h3>
        {Object.entries(score.breakdown).map(([key, val]: any) => (
          <div key={key} className="glass p-3 rounded-lg flex items-center justify-between">
            <span className="text-zinc-400 text-sm capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
            <span className="text-zinc-100 font-semibold text-sm">{val} / {
              key === 'workExperience' ? 25 : key === 'contactInfo' ? 20 : (key === 'summary' || key === 'skills') ? 15 : key === 'formatting' ? 5 : 10
            }</span>
          </div>
        ))}
      </div>

      {score.suggestions?.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-zinc-100 font-semibold text-sm mt-4">Top Suggestions</h3>
          <ul className="space-y-2">
            {score.suggestions.map((s: string, i: number) => (
              <li key={i} className="text-amber-300/80 text-sm flex gap-2 items-start"><div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-400/50 flex-shrink-0" />{s}</li>
            ))}
          </ul>
        </div>
      )}

      {score.missingKeywords?.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-zinc-100 font-semibold text-sm mt-4">Missing Keywords</h3>
          <div className="flex flex-wrap gap-2">
            {score.missingKeywords.map((k: string) => (
              <span key={k} className="px-2 py-1 bg-red-500/10 text-red-400 text-xs rounded-md border border-red-500/20">{k}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ChatPanel({ resumeId }: { resumeId: string }) {
  const [messages, setMessages] = useState<Array<{role: 'user'|'model', text: string}>>([{role: 'model', text: "Hi! I'm your AI career coach. Ask me anything about your resume or career goals!"}])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  async function handleSend() {
    if (!input.trim() || isLoading) return
    const msg = input.trim()
    setInput('')
    const newHistory = [...messages, { role: 'user' as const, text: msg }]
    setMessages(newHistory)
    setIsLoading(true)

    try {
      const res = await resumeApi.chat(resumeId, msg, messages)
      setMessages([...newHistory, { role: 'model', text: res.reply }])
    } catch {
      toast.error('Failed to send message')
      setMessages([...newHistory, { role: 'model', text: "Sorry, I ran into an error." }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {m.role === 'model' && <div className="w-8 h-8 rounded-full bg-violet-600/20 flex items-center justify-center text-violet-400"><Bot className="w-4 h-4"/></div>}
            <div className={`p-3 rounded-2xl max-w-[80%] text-sm leading-relaxed ${m.role === 'user' ? 'bg-violet-600 text-white rounded-tr-sm' : 'glass rounded-tl-sm text-zinc-300'}`}>
              {m.text}
            </div>
            {m.role === 'user' && <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400"><User className="w-4 h-4"/></div>}
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3 justify-start">
             <div className="w-8 h-8 rounded-full bg-violet-600/20 flex items-center justify-center text-violet-400"><Bot className="w-4 h-4"/></div>
             <div className="p-3 rounded-2xl glass rounded-tl-sm text-zinc-400 text-sm flex items-center gap-1">
               <div className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce" style={{ animationDelay: '0ms' }} />
               <div className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce" style={{ animationDelay: '150ms' }} />
               <div className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce" style={{ animationDelay: '300ms' }} />
             </div>
          </div>
        )}
      </div>
      <div className="p-4 border-t border-zinc-800/60 bg-zinc-950/50">
        <div className="relative">
          <input 
            value={input} 
            onChange={e => setInput(e.target.value)} 
            onKeyDown={e => e.key === 'Enter' && handleSend()}
            placeholder="Ask about your resume..."
            className="w-full bg-zinc-900 border border-zinc-700 rounded-xl py-3 pl-4 pr-12 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
          <button 
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="absolute right-2 top-2 p-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Editor ───────────────────────────────────────────────────

export default function ResumeEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('idle')

  const { data, isLoading } = useQuery({
    queryKey: ['resume', id],
    queryFn: () => resumeApi.get(id!),
    enabled: !!id,
  })

  const resume = (data as any)?.resume
  const [formData, setFormData] = useState<any>(() => location.state?.prefillData || {})
  const [detectedFields, setDetectedFields] = useState<string[]>(() => location.state?.detectedFields || SECTION_ORDER)
  const [addingSections, setAddingSections] = useState(false)
  const [activeTab, setActiveTab] = useState<'preview' | 'ats' | 'chat'>('preview')

  useEffect(() => {
    if (resume) {
      setFormData((prev: any) => Object.keys(prev).length ? prev : resume.formData)
      setDetectedFields((resume.detectedFields as string[]) || SECTION_ORDER)
    }
  }, [resume])

  const doSave = useCallback(async (fd: any) => {
    if (!id) return
    setSaveStatus('saving')
    try {
      await resumeApi.update(id, { formData: fd })
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch {
      setSaveStatus('idle')
    }
  }, [id])

  const debouncedSave = useDebounce(doSave, 30000)

  function updateSection(section: string, value: any) {
    const next = { ...formData, [section]: value }
    setFormData(next)
    debouncedSave(next)
  }

  const availableToAdd = SECTION_ORDER.filter(s => !detectedFields.includes(s))

  if (isLoading) return (
    <AppLayout>
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-pulse text-zinc-600">Loading editor...</div>
      </div>
    </AppLayout>
  )

  return (
    <AppLayout>
      <div className="flex h-[calc(100vh-0px)]">
        {/* Form panel */}
        <div className="w-1/2 border-r border-zinc-800/60 overflow-y-auto">
          <div className="sticky top-0 z-10 bg-zinc-950/95 backdrop-blur-sm border-b border-zinc-800/60 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="font-semibold text-zinc-100">Edit Resume</h1>
              {saveStatus === 'saving' && <span className="text-xs text-zinc-500 flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />Saving...</span>}
              {saveStatus === 'saved' && <span className="text-xs text-green-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5"/>Saved</span>}
            </div>
            <div className="flex gap-2">
              <button onClick={() => navigate('/resume/new')} className="btn btn-ghost btn-sm gap-1"><ChevronLeft className="w-4 h-4"/>Back</button>
              <button onClick={() => { doSave(formData); navigate(`/resume/${id}/export`) }} className="btn btn-primary btn-sm gap-1">
                Export <ChevronRight className="w-4 h-4"/>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {SECTION_ORDER.filter(s => detectedFields.includes(s)).map(section => (
              <div key={section} className="card">
                <h3 className="font-semibold text-zinc-100 mb-4 text-sm">{SECTION_LABELS[section]}</h3>
                <FormSection section={section} data={formData[section]} onChange={v => updateSection(section, v)} />
              </div>
            ))}

            {/* Add section */}
            {availableToAdd.length > 0 && (
              <div>
                {addingSections ? (
                  <div className="card">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold text-zinc-100 text-sm">Add a section</h3>
                      <button onClick={() => setAddingSections(false)} className="btn-ghost p-1"><X className="w-4 h-4"/></button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {availableToAdd.map(s => (
                        <button key={s} onClick={() => { setDetectedFields(prev=>[...prev,s]); setAddingSections(false) }} className="btn btn-secondary btn-sm">{SECTION_LABELS[s]}</button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setAddingSections(true)} className="btn btn-ghost btn-sm gap-1 w-full border border-dashed border-zinc-700 hover:border-violet-500/50"><Plus className="w-4 h-4"/>Add section</button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right panel (Tabs: Preview, ATS, Chat) */}
        <div className="w-1/2 bg-zinc-900 flex flex-col">
          <div className="sticky top-0 z-10 bg-zinc-950/95 backdrop-blur-sm border-b border-zinc-800/60 px-6 py-4 flex items-center gap-2">
            <button onClick={() => setActiveTab('preview')} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'preview' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'}`}>
              <Eye className="w-4 h-4" /> Preview
            </button>
            <button onClick={() => setActiveTab('ats')} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'ats' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'}`}>
              <Activity className="w-4 h-4" /> ATS Score
            </button>
            <button onClick={() => setActiveTab('chat')} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeTab === 'chat' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'}`}>
              <MessageSquare className="w-4 h-4" /> AI Assistant
            </button>
          </div>
          
          <div className="flex-1 overflow-hidden flex flex-col">
            {activeTab === 'preview' && (
              <div className="flex-1 overflow-auto p-6">
                <div className="w-full" style={{ minHeight: '800px' }}>
                  <LivePreview templateId={resume?.templateId || 'minimal'} formData={formData} />
                </div>
              </div>
            )}
            {activeTab === 'ats' && id && <ATSPanel resumeId={id} />}
            {activeTab === 'chat' && id && <ChatPanel resumeId={id} />}
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
