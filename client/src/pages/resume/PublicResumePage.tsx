import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { resumeApi } from '../../api'
import { Sparkles, ExternalLink } from 'lucide-react'

export default function PublicResumePage() {
  const { token } = useParams<{ token: string }>()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['shared-resume', token],
    queryFn: () => resumeApi.getShared(token!),
    enabled: !!token,
  })

  const resume = (data as any)?.resume
  const p = resume?.formData?.personalInfo || {}

  if (isLoading) return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
      <div className="animate-pulse text-zinc-600">Loading resume...</div>
    </div>
  )

  if (isError || !resume) return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
      <div className="text-center">
        <p className="text-zinc-400 mb-4">This resume is no longer available.</p>
        <Link to="/" className="btn btn-primary btn-sm">Go home</Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Top bar */}
      <div className="bg-zinc-900 border-b border-zinc-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-400" />
          <span className="font-display text-sm font-bold text-zinc-300">Aura Resume</span>
        </div>
        <Link to="/signup" className="btn btn-primary btn-sm gap-1">
          Get your own <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      {/* Resume content */}
      <div className="max-w-3xl mx-auto py-12 px-6">
        <div className="bg-white rounded-2xl shadow-elevated overflow-hidden text-zinc-800">
          {/* Header */}
          <div className="bg-gradient-to-r from-violet-700 to-purple-800 text-white p-10">
            <h1 className="text-3xl font-bold mb-1">{p.name || 'Resume'}</h1>
            {p.jobTitle && <p className="text-violet-200 mb-4">{p.jobTitle}</p>}
            <div className="flex flex-wrap gap-4 text-sm text-violet-200">
              {p.email && <span>{p.email}</span>}
              {p.phone && <span>{p.phone}</span>}
              {p.location && <span>{p.location}</span>}
            </div>
          </div>

          {/* Body */}
          <div className="p-10 space-y-8">
            {p.summary && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">Summary</h2>
                <p className="text-zinc-600 leading-relaxed">{p.summary}</p>
              </div>
            )}

            {resume.formData?.experience?.length > 0 && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">Experience</h2>
                <div className="space-y-5">
                  {resume.formData.experience.map((e: any, i: number) => (
                    <div key={i}>
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-zinc-800">{e.company}</p>
                          <p className="text-violet-700 text-sm">{e.role}</p>
                        </div>
                        <p className="text-zinc-500 text-sm">{e.startDate}{e.endDate && ` — ${e.isCurrent ? 'Present' : e.endDate}`}</p>
                      </div>
                      {e.bullets?.filter((b: string) => b).map((b: string, bi: number) => (
                        <p key={bi} className="text-zinc-600 text-sm mt-1 pl-4 border-l-2 border-violet-200">{b}</p>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {resume.formData?.skills?.length > 0 && (
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">Skills</h2>
                <div className="space-y-2">
                  {resume.formData.skills.map((s: any, i: number) => (
                    <div key={i} className="flex gap-3">
                      <span className="font-medium text-zinc-700 w-32 flex-shrink-0">{s.category}</span>
                      <span className="text-zinc-500">{s.items?.join(', ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-zinc-600 text-xs mt-6">
          Created with <span className="text-violet-400">✦ Aura</span> · <Link to="/signup" className="hover:text-violet-400 transition-colors">Build yours for free</Link>
        </p>
      </div>
    </div>
  )
}
