import { useState, useCallback, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import { resumeApi } from '../../api'
import AppLayout from '../../components/layout/AppLayout'
import {
  Upload, FileCode2, Bot, User, Send, Download, Eye, EyeOff,
  CheckCircle2, RefreshCw, X, Sparkles, ArrowLeft, AlertCircle,
  ChevronRight, Layers, ListChecks, MessageSquare
} from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'

interface TemplateField {
  key: string
  label: string
  question: string
  type: 'text' | 'textarea' | 'date' | 'list'
  placeholder: string
  required: boolean
}

interface ChatMessage {
  role: 'user' | 'model'
  text: string
}

type Step = 'upload' | 'analyzing' | 'chat' | 'preview' | 'done'

export default function CustomTemplatePage() {
  const navigate = useNavigate()
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // State
  const [step, setStep] = useState<Step>('upload')
  const [htmlTemplate, setHtmlTemplate] = useState<string>('')
  const [templateMeta, setTemplateMeta] = useState<{ templateTitle: string; description: string } | null>(null)
  const [fields, setFields] = useState<TemplateField[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputText, setInputText] = useState('')
  const [isAiTyping, setIsAiTyping] = useState(false)
  const [filledHtml, setFilledHtml] = useState<string>('')
  const [showPreview, setShowPreview] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0)

  // Scroll chat to bottom on new messages
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isAiTyping])

  // Progress %
  const filledCount = fields.filter(f => answers[f.key]?.trim()).length
  const progress = fields.length > 0 ? Math.round((filledCount / fields.length) * 100) : 0

  // ── Upload handler ───────────────────────────────────────────────
  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0]
    if (!file) return
    setStep('analyzing')

    try {
      const result = await resumeApi.analyzeCustomTemplate(file)
      const { analysis, htmlContent } = result

      setHtmlTemplate(htmlContent)
      setFields(analysis.fields || [])
      setTemplateMeta({ templateTitle: analysis.templateTitle, description: analysis.description })

      // Start the conversation with a greeting + first question
      const firstField = analysis.fields?.[0]
      const greeting = firstField
        ? `Hi! I've analyzed your template — **${analysis.templateTitle}**. It has **${analysis.fields.length} fields** to fill in.\n\nLet's start! ${firstField.question}`
        : `Hi! I've analyzed your template. Unfortunately I couldn't detect any placeholders. Make sure your HTML uses {{field_name}}, [FIELD], or __field__ style placeholders.`

      setMessages([{ role: 'model', text: greeting }])
      setStep('chat')
      toast.success(`Template analyzed! Found ${analysis.fields.length} fields to fill.`)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to analyze template. Make sure it is a valid HTML file.')
      setStep('upload')
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/html': ['.html'] },
    maxSize: 1 * 1024 * 1024,
    maxFiles: 1,
    disabled: step !== 'upload',
  })

  // ── Send message (AI extracts answers from user text) ────────────
  async function handleSend() {
    if (!inputText.trim() || isAiTyping) return
    const msg = inputText.trim()
    setInputText('')

    const newHistory: ChatMessage[] = [...messages, { role: 'user', text: msg }]
    setMessages(newHistory)
    setIsAiTyping(true)

    try {
      const res = await resumeApi.customTemplateChat({
        message: msg,
        fields,
        answers,
        history: newHistory.slice(-10).map(m => ({ role: m.role, text: m.text })),
      })

      const updatedAnswers: Record<string, string> = res.updatedAnswers || answers
      setAnswers(updatedAnswers)

      const filled = fields.filter(f => updatedAnswers[f.key]?.trim()).length
      setCurrentFieldIndex(filled)

      setMessages([...newHistory, { role: 'model', text: res.reply }])

      // Auto-generate preview as fields fill up
      if (filled > 0 && filled !== filledCount) {
        generatePreview(updatedAnswers)
      }

      if (res.isComplete) {
        setStep('preview')
        toast.success('All fields collected! Check the preview and download your PDF.')
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'AI failed to respond. Please try again.')
      setMessages([...newHistory, { role: 'model', text: 'Sorry, I ran into an error. Please try again.' }])
    } finally {
      setIsAiTyping(false)
    }
  }

  // ── Quick-fill: user clicks a field chip to jump to it ───────────
  function handleQuickAnswer(field: TemplateField) {
    setInputText(`My ${field.label.toLowerCase()} is `)
  }

  // ── Generate filled HTML preview ─────────────────────────────────
  async function generatePreview(currentAnswers = answers) {
    if (!htmlTemplate) return
    try {
      // Client-side placeholder fill (instant, no API call)
      let filled = htmlTemplate
      for (const field of fields) {
        const val = currentAnswers[field.key] || ''
        const patterns = [
          new RegExp(`\\{\\{${field.key}\\}\\}`, 'gi'),
          new RegExp(`\\[${field.key.toUpperCase()}\\]`, 'gi'),
          new RegExp(`__${field.key}__`, 'gi'),
          new RegExp(`\\[${field.label}\\]`, 'gi'),
        ]
        patterns.forEach(p => { filled = filled.replace(p, val || `[${field.label}]`) })
      }
      setFilledHtml(filled)
    } catch { /* silent */ }
  }

  // Regenerate preview whenever answers change
  useEffect(() => {
    if (htmlTemplate && fields.length > 0) generatePreview()
  }, [answers, htmlTemplate])

  // ── Export PDF ───────────────────────────────────────────────────
  async function handleExport() {
    setExporting(true)
    try {
      const blob = await resumeApi.exportCustomTemplate({ htmlTemplate, fields, answers })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${answers['full_name'] || answers['name'] || 'custom-resume'}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('PDF downloaded!')
      setStep('done')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to generate PDF.')
    } finally {
      setExporting(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="flex h-[calc(100vh-64px)]">

        {/* ── LEFT PANEL ─────────────────────────────────────────── */}
        <div className="w-[420px] flex-shrink-0 border-r border-zinc-800/60 flex flex-col bg-zinc-950">

          {/* Header */}
          <div className="px-6 py-4 border-b border-zinc-800/60 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/resume/new')} className="btn-ghost p-1.5 rounded-lg">
                <ArrowLeft className="w-4 h-4 text-zinc-400" />
              </button>
              <div>
                <h1 className="font-semibold text-zinc-100 text-sm flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-violet-400" />
                  Custom Template
                </h1>
                {templateMeta && (
                  <p className="text-xs text-zinc-500 mt-0.5 truncate max-w-[240px]">{templateMeta.templateTitle}</p>
                )}
              </div>
            </div>
            {step !== 'upload' && step !== 'analyzing' && (
              <button onClick={() => { setStep('upload'); setHtmlTemplate(''); setFields([]); setAnswers({}); setMessages([]) }}
                className="btn-ghost p-1.5 text-zinc-500 hover:text-red-400">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Progress bar (chat/preview steps) */}
          {(step === 'chat' || step === 'preview' || step === 'done') && fields.length > 0 && (
            <div className="px-6 py-3 border-b border-zinc-800/40">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-zinc-500">Fields filled</span>
                <span className="text-xs font-semibold text-violet-400">{filledCount}/{fields.length}</span>
              </div>
              <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-600 to-purple-500 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              {/* Field chips */}
              <div className="flex flex-wrap gap-1.5 mt-3">
                {fields.map(f => {
                  const filled = !!answers[f.key]?.trim()
                  return (
                    <button
                      key={f.key}
                      onClick={() => !filled && handleQuickAnswer(f)}
                      className={clsx(
                        'text-[10px] px-2 py-0.5 rounded-full border font-medium transition-all',
                        filled
                          ? 'bg-green-500/10 border-green-500/30 text-green-400 cursor-default'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:border-violet-500/50 hover:text-violet-300 cursor-pointer'
                      )}
                    >
                      {filled ? <CheckCircle2 className="w-2.5 h-2.5 inline mr-1" /> : null}
                      {f.label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* ── STEP: UPLOAD ─────────────────────────────────────── */}
          {(step === 'upload' || step === 'analyzing') && (
            <div className="flex-1 p-6 flex flex-col gap-6 overflow-y-auto">
              {step === 'analyzing' ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-violet-600/10 flex items-center justify-center">
                    <Sparkles className="w-8 h-8 text-violet-400 animate-pulse" />
                  </div>
                  <p className="text-zinc-100 font-semibold">Analyzing your template...</p>
                  <p className="text-zinc-500 text-sm text-center">AI is reading your HTML and detecting all fields that need to be filled in.</p>
                  <div className="w-48 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-violet-600 rounded-full animate-pulse" style={{ width: '70%' }} />
                  </div>
                </div>
              ) : (
                <>
                  {/* Instructions */}
                  <div className="card border-violet-500/20 bg-violet-500/5">
                    <h3 className="text-sm font-semibold text-zinc-100 mb-2 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-violet-400" /> How it works
                    </h3>
                    <ol className="space-y-2 text-xs text-zinc-400">
                      <li className="flex gap-2"><span className="text-violet-400 font-bold">1.</span> Upload your HTML resume template</li>
                      <li className="flex gap-2"><span className="text-violet-400 font-bold">2.</span> AI detects all placeholders like <code className="text-violet-300 bg-violet-500/10 px-1 rounded">{'{{name}}'}</code> or <code className="text-violet-300 bg-violet-500/10 px-1 rounded">[EMAIL]</code></li>
                      <li className="flex gap-2"><span className="text-violet-400 font-bold">3.</span> Chat with AI — it asks you questions to fill each field</li>
                      <li className="flex gap-2"><span className="text-violet-400 font-bold">4.</span> Preview the filled template and download as PDF</li>
                    </ol>
                  </div>

                  {/* Template format tip */}
                  <div className="card border-amber-500/20 bg-amber-500/5">
                    <p className="text-xs text-amber-300/80 flex gap-2">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-amber-400" />
                      Your HTML template should use placeholders like <span className="font-mono text-amber-200">{'{{full_name}}'}</span>, <span className="font-mono text-amber-200">[JOB_TITLE]</span>, or <span className="font-mono text-amber-200">__email__</span> to mark fields.
                    </p>
                  </div>

                  {/* Drop zone */}
                  <div
                    {...getRootProps()}
                    className={clsx(
                      'drop-zone min-h-[160px] flex flex-col items-center justify-center cursor-pointer',
                      isDragActive && 'drop-zone-active'
                    )}
                  >
                    <input {...getInputProps()} />
                    <FileCode2 className={clsx('w-10 h-10 mb-3', isDragActive ? 'text-violet-400' : 'text-zinc-600')} />
                    <p className="text-zinc-300 font-medium mb-1">
                      {isDragActive ? 'Drop your HTML template here!' : 'Drop your HTML template here'}
                    </p>
                    <p className="text-zinc-600 text-xs">Accepts .html · max 1 MB</p>
                    <button className="btn btn-secondary btn-sm mt-4">Browse files</button>
                  </div>

                  {/* Sample template download */}
                  <div className="text-center">
                    <p className="text-xs text-zinc-600 mb-2">Don't have a template?</p>
                    <button
                      onClick={() => {
                        const sample = `<!DOCTYPE html>
<html>
<head>
<style>
  body { font-family: Arial, sans-serif; max-width: 800px; margin: 40px auto; color: #333; }
  h1 { color: #4f46e5; margin-bottom: 4px; }
  .subtitle { color: #6b7280; margin-bottom: 24px; }
  h2 { border-bottom: 2px solid #e5e7eb; padding-bottom: 4px; color: #4f46e5; }
  .contact { display: flex; gap: 16px; font-size: 14px; color: #6b7280; }
</style>
</head>
<body>
  <h1>{{full_name}}</h1>
  <p class="subtitle">{{job_title}}</p>
  <div class="contact">
    <span>{{email}}</span>
    <span>{{phone}}</span>
    <span>{{location}}</span>
  </div>
  <h2>Professional Summary</h2>
  <p>{{professional_summary}}</p>
  <h2>Work Experience</h2>
  <p><strong>{{company_name}}</strong> — {{role_title}}</p>
  <p>{{start_date}} – {{end_date}}</p>
  <p>{{job_responsibilities}}</p>
  <h2>Education</h2>
  <p><strong>{{university_name}}</strong> — {{degree}}</p>
  <p>{{graduation_year}}</p>
  <h2>Skills</h2>
  <p>{{skills_list}}</p>
</body>
</html>`
                        const blob = new Blob([sample], { type: 'text/html' })
                        const url = URL.createObjectURL(blob)
                        const a = document.createElement('a')
                        a.href = url; a.download = 'sample-template.html'; a.click()
                        URL.revokeObjectURL(url)
                      }}
                      className="btn btn-ghost btn-sm gap-1.5 text-violet-400 hover:text-violet-300"
                    >
                      <Download className="w-3.5 h-3.5" /> Download sample template
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── STEP: CHAT ───────────────────────────────────────── */}
          {(step === 'chat' || step === 'preview' || step === 'done') && (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m, i) => (
                  <div key={i} className={clsx('flex gap-2.5', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                    {m.role === 'model' && (
                      <div className="w-7 h-7 rounded-full bg-violet-600/20 flex items-center justify-center text-violet-400 flex-shrink-0 mt-0.5">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div
                      className={clsx(
                        'px-3 py-2 rounded-2xl text-sm leading-relaxed max-w-[82%] whitespace-pre-wrap',
                        m.role === 'user'
                          ? 'bg-violet-600 text-white rounded-tr-sm'
                          : 'glass text-zinc-300 rounded-tl-sm'
                      )}
                    >
                      {m.text.replace(/\*\*(.*?)\*\*/g, '$1')}
                    </div>
                    {m.role === 'user' && (
                      <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 flex-shrink-0 mt-0.5">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                ))}

                {isAiTyping && (
                  <div className="flex gap-2.5 justify-start">
                    <div className="w-7 h-7 rounded-full bg-violet-600/20 flex items-center justify-center text-violet-400 flex-shrink-0">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                    <div className="px-3 py-2.5 rounded-2xl glass rounded-tl-sm flex items-center gap-1">
                      {[0, 150, 300].map(d => (
                        <div key={d} className="w-1.5 h-1.5 rounded-full bg-zinc-500 animate-bounce" style={{ animationDelay: `${d}ms` }} />
                      ))}
                    </div>
                  </div>
                )}

                {step === 'preview' && (
                  <div className="flex justify-center py-2">
                    <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/20 rounded-full text-green-400 text-sm">
                      <CheckCircle2 className="w-4 h-4" /> All fields collected! See preview →
                    </div>
                  </div>
                )}

                <div ref={chatBottomRef} />
              </div>

              {/* Input */}
              {(step === 'chat') && (
                <div className="p-3 border-t border-zinc-800/60 bg-zinc-950/80">
                  <div className="relative">
                    <input
                      value={inputText}
                      onChange={e => setInputText(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                      placeholder="Type your answer..."
                      disabled={isAiTyping}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl py-2.5 pl-4 pr-11 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 disabled:opacity-50"
                    />
                    <button
                      onClick={handleSend}
                      disabled={isAiTyping || !inputText.trim()}
                      className="absolute right-2 top-1.5 p-1.5 bg-violet-600 text-white rounded-lg hover:bg-violet-500 disabled:opacity-40 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── RIGHT PANEL: LIVE PREVIEW ──────────────────────────── */}
        <div className="flex-1 flex flex-col bg-zinc-900 overflow-hidden">

          {/* Toolbar */}
          <div className="px-6 py-4 border-b border-zinc-800/60 flex items-center justify-between bg-zinc-950/80">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <Eye className="w-4 h-4 text-violet-400" /> Live Preview
              </h2>
              {filledCount > 0 && (
                <span className="text-xs text-zinc-500">{filledCount}/{fields.length} fields filled</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPreview(v => !v)}
                className="btn btn-ghost btn-sm gap-1.5"
              >
                {showPreview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showPreview ? 'Hide' : 'Show'}
              </button>

              {(step === 'preview' || step === 'chat') && filledCount > 0 && (
                <button
                  onClick={handleExport}
                  disabled={exporting}
                  className="btn btn-primary btn-sm gap-2 shadow-glow"
                >
                  {exporting
                    ? <><RefreshCw className="w-4 h-4 animate-spin" />Generating...</>
                    : <><Download className="w-4 h-4" />Download PDF</>
                  }
                </button>
              )}

              {step === 'done' && (
                <button onClick={() => navigate('/resume/new')} className="btn btn-secondary btn-sm gap-2">
                  <ChevronRight className="w-4 h-4" /> Make another resume
                </button>
              )}
            </div>
          </div>

          {/* Preview iframe / empty state */}
          <div className="flex-1 overflow-auto p-6">
            {!showPreview ? (
              <div className="flex-1 flex items-center justify-center h-full text-zinc-600 flex-col gap-3">
                <EyeOff className="w-10 h-10" />
                <p className="text-sm">Preview hidden</p>
              </div>
            ) : filledHtml ? (
              <div className="w-full h-full rounded-xl overflow-hidden border border-zinc-700/50 shadow-elevated bg-white">
                <iframe
                  srcDoc={filledHtml}
                  title="Template Preview"
                  className="w-full h-full"
                  sandbox="allow-same-origin"
                />
              </div>
            ) : (
              <div className="flex items-center justify-center h-full flex-col gap-4 text-zinc-600">
                {step === 'upload' || step === 'analyzing' ? (
                  <>
                    <FileCode2 className="w-14 h-14 opacity-30" />
                    <p className="text-sm">Upload a template to see a live preview here</p>
                  </>
                ) : (
                  <>
                    <MessageSquare className="w-14 h-14 opacity-30" />
                    <p className="text-sm">Start answering questions — preview updates as you go</p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Fields summary sidebar (preview step) */}
          {step === 'preview' && fields.length > 0 && (
            <div className="border-t border-zinc-800/60 p-4 bg-zinc-950/60 max-h-48 overflow-y-auto">
              <h3 className="text-xs font-semibold text-zinc-400 mb-3 uppercase tracking-wider flex items-center gap-2">
                <ListChecks className="w-3.5 h-3.5" /> Collected Information
              </h3>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                {fields.map(f => (
                  <div key={f.key} className="text-xs">
                    <span className="text-zinc-500">{f.label}: </span>
                    <span className="text-zinc-300 font-medium truncate">
                      {answers[f.key] || <span className="text-zinc-600 italic">empty</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
