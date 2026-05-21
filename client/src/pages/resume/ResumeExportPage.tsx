import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { resumeApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import { Download, Link as LinkIcon, Edit, Plus, RefreshCw, CheckCircle2, FileText } from 'lucide-react'
import { toast } from 'sonner'

export default function ResumeExportPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [exporting, setExporting] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [fileName, setFileName] = useState('')

  const { data } = useQuery({
    queryKey: ['resume', id],
    queryFn: () => resumeApi.get(id!),
    enabled: !!id,
  })

  const resume = (data as any)?.resume
  const defaultName = `${(resume?.formData as any)?.personalInfo?.name || 'Resume'}_Resume`.replace(/\s+/g, '_')

  async function handleExport() {
    setExporting(true)
    try {
      const result = await resumeApi.export(id!)
      if (result.url) {
        window.open(result.url, '_blank')
        toast.success('PDF generated! Download starting...')
      }
    } catch {
      toast.error('PDF generation failed. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  async function handleShare() {
    setSharing(true)
    try {
      const result = await resumeApi.share(id!)
      await navigator.clipboard.writeText(result.shareUrl)
      toast.success('Shareable link copied to clipboard!')
    } catch {
      toast.error('Failed to generate share link')
    } finally {
      setSharing(false)
    }
  }

  return (
    <AppLayout>
      <div className="max-w-xl mx-auto px-6 py-16">
        {/* Progress */}
        <div className="flex items-center gap-2 mb-12">
          <div className="flex items-center gap-2 text-sm text-zinc-600"><div className="w-6 h-6 rounded-full bg-zinc-700 text-zinc-400 text-xs flex items-center justify-center font-bold">1</div>Template</div>
          <div className="flex-1 h-px bg-zinc-700" />
          <div className="flex items-center gap-2 text-sm text-zinc-600"><div className="w-6 h-6 rounded-full bg-zinc-700 text-zinc-400 text-xs flex items-center justify-center font-bold">2</div>Edit</div>
          <div className="flex-1 h-px bg-violet-600" />
          <div className="flex items-center gap-2 text-sm text-violet-400 font-medium"><div className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs flex items-center justify-center font-bold">3</div>Export</div>
        </div>

        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-600 to-emerald-700 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-100 mb-2">Your resume is ready!</h1>
          <p className="text-zinc-500">Download as a professional PDF or share with a link</p>
        </div>

        <div className="card mb-6">
          {/* Preview thumbnail */}
          <div className="h-48 rounded-xl bg-zinc-800 flex items-center justify-center mb-6 border border-zinc-700">
            <FileText className="w-12 h-12 text-zinc-600" />
          </div>

          {/* File name */}
          <div className="mb-6">
            <label className="label">File name</label>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={fileName || defaultName}
                onChange={e => setFileName(e.target.value)}
                placeholder={defaultName}
              />
              <span className="flex items-center px-3 bg-zinc-800 border border-zinc-700 rounded-xl text-zinc-500 text-sm">.pdf</span>
            </div>
            <p className="text-xs text-zinc-600 mt-1.5">PDF · Professional quality · ATS-friendly</p>
          </div>

          {/* Action buttons */}
          <div className="space-y-3">
            <button onClick={handleExport} disabled={exporting} className="btn btn-primary btn-md w-full gap-2 shadow-glow">
              {exporting ? <><RefreshCw className="w-4 h-4 animate-spin" /> Generating PDF (~5 seconds)...</> : <><Download className="w-4 h-4" /> Download PDF</>}
            </button>

            <button onClick={handleShare} disabled={sharing} className="btn btn-secondary btn-md w-full gap-2">
              {sharing ? <><RefreshCw className="w-4 h-4 animate-spin" /> Generating link...</> : <><LinkIcon className="w-4 h-4" /> Copy shareable link</>}
            </button>
          </div>
        </div>

        {/* Secondary actions */}
        <div className="flex gap-3">
          <button onClick={() => navigate(`/resume/${id}/edit`)} className="btn btn-ghost btn-sm flex-1 gap-1">
            <Edit className="w-4 h-4" /> Edit resume
          </button>
          <Link to="/resume/new" className="btn btn-ghost btn-sm flex-1 gap-1">
            <Plus className="w-4 h-4" /> New resume
          </Link>
        </div>

        <p className="text-center text-zinc-600 text-xs mt-6">
          <Link to="/history" className="hover:text-zinc-400 transition-colors">Saved to your account — find it in Resume History</Link>
        </p>
      </div>
    </AppLayout>
  )
}
