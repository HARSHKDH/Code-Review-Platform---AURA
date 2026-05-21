import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Sparkles, CheckCircle2, RefreshCw } from 'lucide-react'
import { authApi } from '../api/auth.api'
import { useAuthStore } from '../store/authStore'
import { toast } from 'sonner'

const schema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z.string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'Must include an uppercase letter')
    .regex(/[0-9]/, 'Must include a number')
    .regex(/[^a-zA-Z0-9]/, 'Must include a special character'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
})

type FormData = z.infer<typeof schema>

function getStrength(pw: string): { level: 0 | 1 | 2 | 3; label: string } {
  if (!pw) return { level: 0, label: '' }
  let score = 0
  if (pw.length >= 8) score++
  if (/[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^a-zA-Z0-9]/.test(pw)) score++
  if (score <= 2) return { level: 1, label: 'Weak' }
  if (score === 3) return { level: 2, label: 'Fair' }
  return { level: 3, label: 'Strong' }
}

function OtpInput({ onComplete }: { onComplete: (otp: string) => void }) {
  const [values, setValues] = useState(['', '', '', '', '', ''])
  const refs = useRef<(HTMLInputElement | null)[]>([])

  function handleChange(i: number, v: string) {
    if (!/^\d?$/.test(v)) return
    const next = [...values]
    next[i] = v
    setValues(next)
    if (v && i < 5) refs.current[i + 1]?.focus()
    if (next.every(c => c !== '')) onComplete(next.join(''))
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !values[i] && i > 0) refs.current[i - 1]?.focus()
  }

  return (
    <div className="flex gap-2 justify-center">
      {values.map((v, i) => (
        <input
          key={i}
          ref={el => { refs.current[i] = el }}
          className="otp-box"
          maxLength={1}
          value={v}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          inputMode="numeric"
        />
      ))}
    </div>
  )
}

export default function SignupPage() {
  const navigate = useNavigate()
  const { setUser, setAccessToken } = useAuthStore()
  const [showPw, setShowPw] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState<'form' | 'otp'>('form')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [resendTimer, setResendTimer] = useState(0)
  const [otpLoading, setOtpLoading] = useState(false)

  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const pw = watch('password', '')
  const strength = getStrength(pw)

  async function onSubmit(data: FormData) {
    setLoading(true)
    try {
      await authApi.register({ name: data.name, email: data.email, password: data.password })
      setRegisteredEmail(data.email)
      setStep('otp')
      startResendTimer()
      toast.success('Account created! Check your email for the code.')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  function startResendTimer() {
    setResendTimer(60)
    const id = setInterval(() => {
      setResendTimer(t => {
        if (t <= 1) { clearInterval(id); return 0 }
        return t - 1
      })
    }, 1000)
  }

  async function handleOtpComplete(otp: string) {
    setOtpLoading(true)
    try {
      const result = await authApi.verifyOtp({ email: registeredEmail, otp })
      setAccessToken(result.accessToken)
      setUser(result.user)
      toast.success('Email verified! Welcome to Aura 🎉')
      navigate('/dashboard')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Invalid code')
    } finally {
      setOtpLoading(false)
    }
  }

  async function handleResend() {
    if (resendTimer > 0) return
    try {
      await authApi.resendOtp({ email: registeredEmail })
      startResendTimer()
      toast.success('New code sent!')
    } catch {
      toast.error('Failed to resend code')
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4 py-16">
      <div className="absolute inset-0 bg-aura-hero pointer-events-none" />

      <div className="relative w-full max-w-[420px]">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-glow">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-2xl font-bold text-zinc-100">Aura</span>
        </div>

        <div className="card animate-scale-in">
          {step === 'form' ? (
            <>
              <h1 className="text-2xl font-bold text-zinc-100 mb-1">Create your account</h1>
              <p className="text-zinc-500 text-sm mb-6">Start building better resumes and code today</p>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="label">Full name</label>
                  <input {...register('name')} className={`input ${errors.name ? 'input-error' : ''}`} placeholder="John Doe" />
                  {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
                </div>

                <div>
                  <label className="label">Email</label>
                  <input {...register('email')} type="email" className={`input ${errors.email ? 'input-error' : ''}`} placeholder="john@example.com" />
                  {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
                </div>

                <div>
                  <label className="label">Password</label>
                  <div className="relative">
                    <input
                      {...register('password')}
                      type={showPw ? 'text' : 'password'}
                      className={`input pr-10 ${errors.password ? 'input-error' : ''}`}
                      placeholder="Min 8 chars, uppercase, number, symbol"
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {pw && (
                    <div className="mt-2">
                      <div className="flex gap-1 mb-1">
                        {[1, 2, 3].map(l => (
                          <div key={l} className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                            strength.level >= l
                              ? l === 1 ? 'strength-weak' : l === 2 ? 'strength-fair' : 'strength-strong'
                              : 'bg-zinc-800'
                          }`} />
                        ))}
                      </div>
                      {strength.label && (
                        <p className={`text-xs ${strength.level === 1 ? 'text-red-400' : strength.level === 2 ? 'text-amber-400' : 'text-green-400'}`}>
                          {strength.label}
                        </p>
                      )}
                    </div>
                  )}
                  {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
                </div>

                <div>
                  <label className="label">Confirm password</label>
                  <div className="relative">
                    <input
                      {...register('confirmPassword')}
                      type={showConfirm ? 'text' : 'password'}
                      className={`input pr-10 ${errors.confirmPassword ? 'input-error' : ''}`}
                      placeholder="Repeat your password"
                    />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="text-red-400 text-xs mt-1">{errors.confirmPassword.message}</p>}
                </div>

                <button type="submit" disabled={loading} className="btn btn-primary btn-md w-full mt-2">
                  {loading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Creating account...</> : 'Create account'}
                </button>
              </form>

              <p className="text-center text-zinc-500 text-sm mt-6">
                Already have an account?{' '}
                <Link to="/login" className="text-violet-400 hover:text-violet-300 font-medium transition-colors">Sign in</Link>
              </p>
            </>
          ) : (
            /* OTP Step */
            <div className="text-center animate-scale-in">
              <div className="w-14 h-14 rounded-full bg-green-500/15 border border-green-500/20 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-7 h-7 text-green-400" />
              </div>
              <h1 className="text-xl font-bold text-zinc-100 mb-1">Check your email</h1>
              <p className="text-zinc-500 text-sm mb-2">
                We sent a 6-digit code to
              </p>
              <p className="text-violet-400 font-medium text-sm mb-6">{registeredEmail}</p>

              <OtpInput onComplete={handleOtpComplete} />

              {otpLoading && (
                <p className="text-violet-400 text-sm mt-4 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" /> Verifying...
                </p>
              )}

              <button
                onClick={handleResend}
                disabled={resendTimer > 0}
                className="mt-6 text-sm text-zinc-500 hover:text-zinc-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {resendTimer > 0 ? `Resend code in ${resendTimer}s` : "Didn't receive it? Resend code"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
