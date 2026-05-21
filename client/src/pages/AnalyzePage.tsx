import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import AppLayout from '../components/layout/AppLayout'
import { reviewApi } from '../api'
import { Upload, CheckCircle2, X, RefreshCw, Info } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'

const FOCUS_AREAS = [
  { id: 'security', label: 'Security vulnerabilities', default: true },
  { id: 'quality', label: 'Code quality', default: false },
  { id: 'performance', label: 'Performance issues', default: false },
  { id: 'best-practices', label: 'Best practices', default: false },
  { id: 'dependencies', label: 'Dependency audit', default: false },
  { id: 'accessibility', label: 'Accessibility', default: false },
]

export default function AnalyzePage() {
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [focusAreas, setFocusAreas] = useState<string[]>(['security'])
  const [loading, setLoading] = useState(false)

  const onDrop = useCallback((accepted: File[], rejected: any[]) => {
    setFileError('')
    if (rejected.length > 0) {
      const err = rejected[0].errors[0]
      if (err.code === 'file-too-large') setFileError('File too large. Maximum size is 50 MB.')
      else if (err.code === 'file-invalid-type') setFileError('Only .zip files are accepted.')
      else setFileError('Invalid file.')
      return
    }
    const f = accepted[0]
    if (!f) return
    if (f.size === 0) { setFileError('File appears to be empty.'); return }
    setFile(f)
    if (!title) setTitle(f.name.replace('.zip', ''))
  }, [title])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/zip': ['.zip'], 'application/x-zip-compressed': ['.zip'] },
    maxSize: 50 * 1024 * 1024,
    maxFiles: 1,
  })

  function toggleFocus(id: string) {
    setFocusAreas(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id])
  }

  async function handleSubmit() {
    if (!file || !title.trim()) return
    setLoading(true)
    try {
      const result = await reviewApi.submit({ file, title: title.trim(), notes, focusAreas })
      toast.success('Review queued! Analyzing your code...')
      navigate(`/review/${result.reviewId}`)
    } catch (err: any) {
      if (err.response?.data?.limitReached) {
        toast.error('Daily review limit reached. Try again tomorrow.')
      } else {
        toast.error(err.response?.data?.message || 'Submission failed')
      }
    } finally {
      setLoading(false)
    }
  }

  const formatSize = (bytes: number) => bytes > 1e6 ? `${(bytes/1e6).toFixed(1)} MB` : `${(bytes/1024).toFixed(0)} KB`

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-zinc-100 mb-1">Analyze My Code</h1>
          <p className="text-zinc-500">Upload your project as a ZIP and get a detailed AI-powered review</p>
        </div>

        {/* Drop zone */}
        <div className="mb-6">
          {!file ? (
            <>
              <div {...getRootProps()} className={clsx('drop-zone min-h-[180px] flex flex-col items-center justify-center', isDragActive && 'drop-zone-active')}>
                <input {...getInputProps()} />
                <Upload className={clsx('w-10 h-10 mb-3', isDragActive ? 'text-violet-400' : 'text-zinc-600')} />
                <p className="text-zinc-300 font-medium mb-1">{isDragActive ? 'Drop your ZIP here!' : 'Drop your project ZIP here'}</p>
                <p className="text-zinc-600 text-sm">or click to browse</p>
                <p className="text-zinc-700 text-xs mt-2">Accepted: .zip only · Max 50 MB</p>
              </div>
              {fileError && <p className="text-red-400 text-sm mt-2 flex items-center gap-1.5"><X className="w-3.5 h-3.5"/>{fileError}</p>}
            </>
          ) : (
            <div className="card border border-green-500/20 bg-green-500/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-zinc-100">{file.name}</p>
                  <p className="text-xs text-zinc-500">{formatSize(file.size)}</p>
                </div>
              </div>
              <button onClick={() => setFile(null)} className="btn-ghost p-2 text-zinc-500"><X className="w-4 h-4"/></button>
            </div>
          )}
        </div>

        {/* Form */}
        <div className="card space-y-5">
          <div>
            <label className="label">Project title <span className="text-red-400">*</span></label>
            <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="My awesome project" />
          </div>

          <div>
            <label className="label">Notes for the AI reviewer <span className="text-zinc-600 font-normal">(optional)</span></label>
            <textarea
              className="input resize-none"
              rows={3}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. This is a Next.js e-commerce site. Focus on authentication security and SQL injection risks. The main entry point is /src/app.js"
            />
          </div>

          <div>
            <label className="label">Analysis focus</label>
            <div className="flex flex-wrap gap-2 mt-2">
              {FOCUS_AREAS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleFocus(id)}
                  className={clsx(
                    'badge cursor-pointer transition-all duration-150',
                    focusAreas.includes(id) ? 'badge-violet' : 'badge-zinc hover:badge-violet'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Rate limit notice */}
          <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
            <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-300">You have <strong>5 free reviews</strong> remaining today. Limit resets daily.</p>
          </div>

          <button
            onClick={handleSubmit}
            disabled={!file || !title.trim() || loading}
            className="btn btn-primary btn-md w-full gap-2 shadow-glow"
          >
            {loading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Submitting...</> : 'Analyze my code →'}
          </button>
        </div>
      </div>
    </AppLayout>
  )
}
