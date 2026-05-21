import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { resumeApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import {
  Upload, CheckCircle2, ChevronRight, Sparkles, RefreshCw, X,
  Activity, ArrowRight, AlertCircle, TrendingUp, Star, FileCode2
} from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'

const TEMPLATES = [
  { id: 'minimal',  name: 'Minimal',           description: 'Clean, single-column. Classic elegance.', color: 'from-zinc-600 to-zinc-700',   atsScore: 95, atsLevel: 'High' },
  { id: 'modern',   name: 'Modern',             description: 'Two-column with violet sidebar accent.',  color: 'from-violet-600 to-purple-700', atsScore: 85, atsLevel: 'Medium' },
  { id: 'classic',  name: 'Classic (ATS Best)', description: 'Traditional ATS-optimized format.',      color: 'from-blue-600 to-indigo-700',   atsScore: 99, atsLevel: 'High' },
  { id: 'creative', name: 'Creative',           description: 'Bold header. Stand out from the crowd.', color: 'from-amber-500 to-orange-600',  atsScore: 70, atsLevel: 'Medium' },
]

const SECTION_LABELS: Record<string, string> = {
  personalInfo: 'Personal Info', experience: 'Experience', education: 'Education',
  skills: 'Skills', projects: 'Projects', certifications: 'Certifications',
  languages: 'Languages', volunteering: 'Volunteering', awards: 'Awards', publications: 'Publications',
}

type Step = 'pick' | 'analyzing' | 'results'

export default function TemplatePickerPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('pick')
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  const [atsScore, setAtsScore] = useState<any>(null)
  const [creating, setCreating] = useState(false)

  // ── Upload + Analyze ─────────────────────────────────────────────
  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0]
    if (!file) return
    setUploadedFile(file)
    setStep('analyzing')
    setAnalysisResult(null)
    setAtsScore(null)

    try {
      const result = await resumeApi.analyzeUpload(file)
      setAnalysisResult(result)

      // Immediately score ATS from detected data
      try {
        const ats = await resumeApi.scoreATS('temp', result.data)
        setAtsScore(ats?.score || null)
      } catch {
        // ATS score is bonus info; don't fail the whole flow
      }

      setStep('results')
      toast.success(`Resume analyzed! Found ${result.detectedFields.length} sections.`)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to analyze resume')
      setStep('pick')
      setUploadedFile(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    maxSize: 5 * 1024 * 1024,
    maxFiles: 1,
    disabled: step === 'analyzing',
  })

  // ── Continue to Editor ────────────────────────────────────────────
  async function handleContinue() {
    if (!selectedTemplate) { toast.error('Please select a template first'); return }
    setCreating(true)
    try {
      const result = await resumeApi.create({
        title: uploadedFile ? uploadedFile.name.replace(/\.(pdf|docx?)$/i, '') : 'My Resume',
        templateId: selectedTemplate,
        detectedFields: analysisResult?.detectedFields || ['personalInfo', 'experience', 'education', 'skills'],
        formData: analysisResult?.data || {},
        sourceFileUrl: analysisResult?.sourceFileUrl,
      })
      navigate(`/resume/${result.resume.id}/edit`, {
        state: { detectedFields: result.resume.detectedFields, prefillData: result.resume.formData }
      })
    } catch {
      toast.error('Failed to create resume')
    } finally {
      setCreating(false)
    }
  }

  // ── Skip to blank resume ─────────────────────────────────────────
  async function handleSkip() {
    if (!selectedTemplate) { toast.error('Please select a template first'); return }
    setCreating(true)
    try {
      const result = await resumeApi.create({
        title: 'My Resume',
        templateId: selectedTemplate,
        detectedFields: ['personalInfo', 'experience', 'education', 'skills', 'projects'],
        formData: {},
      })
      navigate(`/resume/${result.resume.id}/edit`, {
        state: { detectedFields: result.resume.detectedFields, prefillData: {} }
      })
    } catch {
      toast.error('Failed to create resume')
    } finally {
      setCreating(false)
    }
  }

  // ── ATS Score color ───────────────────────────────────────────────
  function scoreColor(s: number) {
    if (s >= 80) return 'text-green-400'
    if (s >= 60) return 'text-amber-400'
    return 'text-red-400'
  }
  function scoreBg(s: number) {
    if (s >= 80) return 'from-green-500/20 to-green-600/5 border-green-500/20'
    if (s >= 60) return 'from-amber-500/20 to-amber-600/5 border-amber-500/20'
    return 'from-red-500/20 to-red-600/5 border-red-500/20'
  }

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-8 py-10">

        {/* Progress steps */}
        <div className="flex items-center gap-0 mb-10">
          {['Choose Template', 'Upload & Analyze', 'Edit & Export'].map((label, i) => {
            const active = step === 'pick' ? i === 0 : step === 'analyzing' ? i <= 1 : i <= 1
            return (
              <div key={i} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${active ? 'bg-violet-600 text-white' : 'bg-zinc-800 text-zinc-500'}`}>
                    {i + 1}
                  </div>
                  <span className={`text-xs mt-1 font-medium whitespace-nowrap ${active ? 'text-zinc-300' : 'text-zinc-600'}`}>{label}</span>
                </div>
                {i < 2 && <div className={`w-20 h-px mx-2 mb-4 ${active && i < 1 ? 'bg-violet-600' : 'bg-zinc-800'}`} />}
              </div>
            )
          })}
        </div>

        {/* ── STEP: PICK ─────────────────────────────────────────── */}
        {(step === 'pick' || step === 'analyzing') && (
          <>
        {/* Custom template option */}
            <div className="mb-6">
              <button
                onClick={() => navigate('/resume/custom-template')}
                className="w-full card border-violet-500/30 hover:border-violet-400/60 bg-gradient-to-r from-violet-600/5 to-purple-600/5 hover:from-violet-600/10 hover:to-purple-600/10 transition-all duration-200 flex items-center gap-4 text-left group"
              >
                <div className="w-12 h-12 rounded-xl bg-violet-600/20 flex items-center justify-center flex-shrink-0 group-hover:bg-violet-600/30 transition-colors">
                  <FileCode2 className="w-6 h-6 text-violet-400" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-zinc-100 mb-0.5 flex items-center gap-2">
                    Use Your Own HTML Template
                    <span className="text-[10px] font-medium px-2 py-0.5 bg-violet-500/20 text-violet-300 rounded-full">NEW</span>
                  </p>
                  <p className="text-xs text-zinc-500 leading-relaxed">Upload your custom HTML template → AI asks you questions → fills it in → export as PDF</p>
                </div>
                <ArrowRight className="w-5 h-5 text-zinc-600 group-hover:text-violet-400 group-hover:translate-x-1 transition-all flex-shrink-0" />
              </button>
            </div>

            {/* Upload zone */}
            <div className="mb-10">
              <h2 className="text-lg font-semibold text-zinc-100 mb-1">Have an existing resume?</h2>
              <p className="text-zinc-500 text-sm mb-4">
                Upload a PDF or DOCX — AI will extract all sections, pre-fill your editor, and run an instant ATS check.
              </p>

              {step === 'analyzing' ? (
                <div className="drop-zone border-violet-500/50 flex flex-col items-center justify-center gap-3 py-10">
                  <Sparkles className="w-9 h-9 text-violet-400 animate-pulse" />
                  <p className="text-violet-300 font-semibold">Analyzing your resume with AI...</p>
                  <p className="text-zinc-500 text-sm">Extracting sections and scoring ATS compatibility</p>
                  <div className="w-48 h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-2">
                    <div className="h-full bg-violet-600 rounded-full animate-[shimmer_1.5s_infinite]" style={{ width: '60%', animation: 'pulse 1s ease-in-out infinite alternate' }} />
                  </div>
                </div>
              ) : (
                <div {...getRootProps()} className={clsx('drop-zone min-h-[140px] flex flex-col items-center justify-center', isDragActive && 'drop-zone-active')}>
                  <input {...getInputProps()} />
                  <Upload className={clsx('w-8 h-8 mb-3', isDragActive ? 'text-violet-400' : 'text-zinc-600')} />
                  <p className="text-zinc-300 font-medium mb-1">{isDragActive ? 'Drop it here!' : 'Drop PDF or DOCX here, or click to browse'}</p>
                  <p className="text-zinc-600 text-xs">Accepted: .pdf, .docx · max 5 MB</p>
                </div>
              )}
            </div>

            {/* Template Grid */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-zinc-100 mb-1">Choose a template</h2>
              <p className="text-zinc-500 text-sm mb-4">Pick a style. Your resume content will be applied automatically.</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {TEMPLATES.map(({ id, name, description, color, atsScore: ts, atsLevel }) => (
                  <button
                    key={id}
                    onClick={() => setSelectedTemplate(id)}
                    className={clsx(
                      'card text-left cursor-pointer transition-all duration-200 hover:border-violet-500/50 relative',
                      selectedTemplate === id ? 'border-violet-500 shadow-glow-sm' : 'border-transparent'
                    )}
                  >
                    {selectedTemplate === id && (
                      <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-violet-600 flex items-center justify-center">
                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                      </div>
                    )}
                    <div className={`h-24 rounded-xl bg-gradient-to-br ${color} mb-3 flex items-center justify-center relative overflow-hidden`}>
                      <div className="absolute top-2 left-2 bg-black/40 backdrop-blur-sm text-[10px] font-semibold text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Activity className="w-3 h-3 text-green-400" /> ATS {ts}/100
                      </div>
                      <div className="text-white/20 text-3xl font-display font-bold">{name[0]}</div>
                    </div>
                    <p className="font-semibold text-zinc-100 text-sm mb-0.5 flex items-center justify-between">
                      {name}
                      {atsLevel === 'High' && <span className="text-[9px] text-green-400 font-medium px-1.5 py-0.5 bg-green-500/10 rounded">Recommended</span>}
                    </p>
                    <p className="text-xs text-zinc-500 leading-relaxed">{description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-between">
              <button
                onClick={handleSkip}
                disabled={!selectedTemplate || creating}
                className="btn btn-secondary btn-md gap-2"
              >
                {creating ? <><RefreshCw className="w-4 h-4 animate-spin" />Creating...</> : 'Start from scratch'}
              </button>
              <p className="text-zinc-600 text-sm">
                {!selectedTemplate ? '← Select a template to continue' : uploadedFile ? '↓ Your resume is being analyzed...' : 'Or upload a resume above to auto-fill'}
              </p>
            </div>
          </>
        )}

        {/* ── STEP: RESULTS ─────────────────────────────────────── */}
        {step === 'results' && analysisResult && (
          <div className="space-y-6 animate-scale-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-zinc-100 mb-1">Resume Analysis Complete</h2>
                <p className="text-zinc-500 text-sm">Found <span className="text-green-400 font-semibold">{analysisResult.detectedFields.length} sections</span> in your resume — {uploadedFile?.name}</p>
              </div>
              <button onClick={() => { setStep('pick'); setUploadedFile(null); setAnalysisResult(null); setAtsScore(null) }} className="btn btn-ghost btn-sm gap-1">
                <X className="w-4 h-4" /> Start over
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* ATS Score card */}
              {atsScore ? (
                <div className={clsx('card bg-gradient-to-br border col-span-1', scoreBg(atsScore.overallScore))}>
                  <div className="flex items-center gap-2 mb-4">
                    <Activity className="w-5 h-5 text-violet-400" />
                    <h3 className="font-semibold text-zinc-100">ATS Score</h3>
                  </div>
                  <div className={`text-6xl font-display font-bold mb-1 ${scoreColor(atsScore.overallScore)}`}>
                    {atsScore.overallScore}
                    <span className="text-2xl text-zinc-500">/100</span>
                  </div>
                  <div className={`text-sm font-semibold mb-4 ${scoreColor(atsScore.overallScore)}`}>
                    Pass Rate: {atsScore.passRate}
                  </div>

                  {/* Mini breakdown */}
                  <div className="space-y-2">
                    {Object.entries(atsScore.breakdown || {}).map(([key, val]: any) => {
                      const max = key === 'workExperience' ? 25 : key === 'contactInfo' ? 20 : key === 'summary' || key === 'skills' ? 15 : key === 'formatting' ? 5 : 10
                      const pct = Math.round((val / max) * 100)
                      return (
                        <div key={key}>
                          <div className="flex justify-between text-xs mb-0.5">
                            <span className="text-zinc-400 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                            <span className="text-zinc-300">{val}/{max}</span>
                          </div>
                          <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all duration-500 ${pct >= 80 ? 'bg-green-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="card border border-zinc-700/50 flex flex-col items-center justify-center gap-3 py-8">
                  <Activity className="w-8 h-8 text-zinc-600" />
                  <p className="text-zinc-500 text-sm text-center">ATS score will be shown in the editor</p>
                </div>
              )}

              {/* Detected sections */}
              <div className="card col-span-1">
                <div className="flex items-center gap-2 mb-4">
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                  <h3 className="font-semibold text-zinc-100">Detected Sections</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {analysisResult.detectedFields.map((f: string) => (
                    <span key={f} className="badge badge-green">{SECTION_LABELS[f] || f}</span>
                  ))}
                </div>
              </div>

              {/* ATS Suggestions */}
              {atsScore?.suggestions?.length > 0 && (
                <div className="card col-span-1">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingUp className="w-5 h-5 text-amber-400" />
                    <h3 className="font-semibold text-zinc-100">Top Improvements</h3>
                  </div>
                  <ul className="space-y-2">
                    {atsScore.suggestions.slice(0, 4).map((s: string, i: number) => (
                      <li key={i} className="text-sm text-amber-300/80 flex gap-2 items-start">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Strengths */}
              {atsScore?.strengths?.length > 0 && (
                <div className="card col-span-1">
                  <div className="flex items-center gap-2 mb-4">
                    <Star className="w-5 h-5 text-green-400" />
                    <h3 className="font-semibold text-zinc-100">Strengths</h3>
                  </div>
                  <ul className="space-y-2">
                    {atsScore.strengths.slice(0, 4).map((s: string, i: number) => (
                      <li key={i} className="text-sm text-green-300/80 flex gap-2 items-start">
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-400 flex-shrink-0 mt-0.5" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Missing keywords */}
              {atsScore?.missingKeywords?.length > 0 && (
                <div className="card col-span-1">
                  <div className="flex items-center gap-2 mb-4">
                    <AlertCircle className="w-5 h-5 text-red-400" />
                    <h3 className="font-semibold text-zinc-100">Missing Keywords</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {atsScore.missingKeywords.slice(0, 12).map((k: string) => (
                      <span key={k} className="px-2 py-1 bg-red-500/10 text-red-400 text-xs rounded-md border border-red-500/20">{k}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Template selection + Continue */}
            <div className="card">
              <h3 className="font-semibold text-zinc-100 mb-1">Choose a template for your resume</h3>
              <p className="text-zinc-500 text-sm mb-4">Your extracted content will be applied to the template you pick.</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {TEMPLATES.map(({ id, name, description, color, atsScore: ts, atsLevel }) => (
                  <button
                    key={id}
                    onClick={() => setSelectedTemplate(id)}
                    className={clsx(
                      'card text-left cursor-pointer transition-all duration-200 hover:border-violet-500/50 relative p-3',
                      selectedTemplate === id ? 'border-violet-500 shadow-glow-sm' : 'border-transparent'
                    )}
                  >
                    {selectedTemplate === id && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-violet-600 flex items-center justify-center">
                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                      </div>
                    )}
                    <div className={`h-16 rounded-lg bg-gradient-to-br ${color} mb-2 flex items-center justify-center relative overflow-hidden`}>
                      <div className="absolute top-1.5 left-1.5 bg-black/40 text-[9px] font-semibold text-white px-1.5 py-0.5 rounded-full flex items-center gap-1">
                        <Activity className="w-2.5 h-2.5 text-green-400" /> ATS {ts}
                      </div>
                      <div className="text-white/20 text-2xl font-bold">{name[0]}</div>
                    </div>
                    <p className="font-semibold text-zinc-100 text-xs mb-0.5">{name}</p>
                    <p className="text-[10px] text-zinc-500">{description}</p>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <p className="text-zinc-500 text-sm">{!selectedTemplate ? 'Select a template above to continue →' : '✓ Template selected'}</p>
                <button
                  onClick={handleContinue}
                  disabled={!selectedTemplate || creating}
                  className="btn btn-primary btn-lg gap-2 shadow-glow"
                >
                  {creating
                    ? <><RefreshCw className="w-4 h-4 animate-spin" />Creating resume...</>
                    : <>Open Editor <ArrowRight className="w-5 h-5" /></>
                  }
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
