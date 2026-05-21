import { useState, useRef, KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, RefreshCw, CheckCircle2, Mail, KeyRound, Lock, Eye, EyeOff } from 'lucide-react'
import { authApi } from '../api/auth.api'
import { toast } from 'sonner'

type Step = 'email' | 'otp' | 'password' | 'done'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  // ── Step 1: Send OTP ───────────────────────────────────────────
  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await authApi.forgotPassword({ email })
      toast.success('OTP sent! Check your inbox.')
      setStep('otp')
    } catch {
      toast.error('Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Step 2: Verify OTP ─────────────────────────────────────────
  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    const otpString = otp.join('')
    if (otpString.length !== 6) { toast.error('Please enter all 6 digits'); return }
    setLoading(true)
    try {
      const result = await authApi.verifyPasswordOtp({ email, otp: otpString })
      setResetToken(result.resetToken)
      toast.success('OTP verified! Set your new password.')
      setStep('password')
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Invalid or expired OTP')
    } finally {
      setLoading(false)
    }
  }

  // ── Step 3: Set New Password ───────────────────────────────────
  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword !== confirmPassword) { toast.error("Passwords don't match"); return }
    if (newPassword.length < 8) { toast.error('Password must be at least 8 characters'); return }
    if (!/[A-Z]/.test(newPassword)) { toast.error('Must contain at least one uppercase letter'); return }
    if (!/[0-9]/.test(newPassword)) { toast.error('Must contain at least one number'); return }
    if (!/[^a-zA-Z0-9]/.test(newPassword)) { toast.error('Must contain at least one special character'); return }

    setLoading(true)
    try {
      await authApi.resetPassword({ token: resetToken, newPassword })
      setStep('done')
      setTimeout(() => navigate('/login'), 3000)
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Reset failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── OTP Input Handlers ─────────────────────────────────────────
  function handleOtpChange(index: number, value: string) {
    if (!/^\d*$/.test(value)) return
    const newOtp = [...otp]
    newOtp[index] = value.slice(-1)
    setOtp(newOtp)
    if (value && index < 5) otpRefs.current[index + 1]?.focus()
  }

  function handleOtpKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent) {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted.length === 6) {
      setOtp(pasted.split(''))
      otpRefs.current[5]?.focus()
    }
  }

  async function handleResendOtp() {
    setLoading(true)
    try {
      await authApi.forgotPassword({ email })
      toast.success('New OTP sent!')
      setOtp(['', '', '', '', '', ''])
      otpRefs.current[0]?.focus()
    } catch {
      toast.error('Failed to resend OTP')
    } finally {
      setLoading(false)
    }
  }

  const stepLabels = ['Email', 'Verify OTP', 'New Password']
  const stepIndex = step === 'email' ? 0 : step === 'otp' ? 1 : 2

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-aura-hero pointer-events-none" />
      <div className="relative w-full max-w-[420px]">

        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-glow">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-2xl font-bold">Aura</span>
        </div>

        {/* Step Indicator */}
        {step !== 'done' && (
          <div className="flex items-center justify-center gap-0 mb-8">
            {stepLabels.map((label, i) => (
              <div key={i} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${
                    i < stepIndex ? 'bg-violet-600 text-white' :
                    i === stepIndex ? 'bg-violet-600 text-white ring-4 ring-violet-500/30' :
                    'bg-zinc-800 text-zinc-500'
                  }`}>
                    {i < stepIndex ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                  </div>
                  <span className={`text-xs mt-1.5 font-medium ${i <= stepIndex ? 'text-zinc-300' : 'text-zinc-600'}`}>{label}</span>
                </div>
                {i < stepLabels.length - 1 && (
                  <div className={`w-16 h-0.5 mb-5 mx-1 transition-all duration-500 ${i < stepIndex ? 'bg-violet-600' : 'bg-zinc-800'}`} />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="card animate-scale-in">

          {/* ── Step 1: Email ── */}
          {step === 'email' && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 flex items-center justify-center">
                  <Mail className="w-5 h-5 text-violet-400" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-zinc-100">Forgot password?</h1>
                  <p className="text-zinc-500 text-sm">We'll send a 6-digit OTP to your email</p>
                </div>
              </div>
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="label">Email address</label>
                  <input
                    type="email"
                    className="input"
                    placeholder="john@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary btn-md w-full">
                  {loading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Sending OTP...</> : 'Send OTP'}
                </button>
              </form>
            </>
          )}

          {/* ── Step 2: OTP ── */}
          {step === 'otp' && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-violet-500/15 flex items-center justify-center">
                  <KeyRound className="w-5 h-5 text-violet-400" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-zinc-100">Check your inbox</h1>
                  <p className="text-zinc-500 text-sm">We sent a code to <span className="text-zinc-300">{email}</span></p>
                </div>
              </div>
              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <div>
                  <label className="label mb-3">Enter 6-digit code</label>
                  <div className="flex gap-2 justify-center" onPaste={handleOtpPaste}>
                    {otp.map((digit, i) => (
                      <input
                        key={i}
                        ref={el => { otpRefs.current[i] = el }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={e => handleOtpChange(i, e.target.value)}
                        onKeyDown={e => handleOtpKeyDown(i, e)}
                        className="w-12 h-14 text-center text-xl font-bold rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all"
                        autoFocus={i === 0}
                      />
                    ))}
                  </div>
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary btn-md w-full">
                  {loading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Verifying...</> : 'Verify Code'}
                </button>
              </form>
              <p className="text-center text-zinc-500 text-sm mt-4">
                Didn't receive it?{' '}
                <button
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="text-violet-400 hover:text-violet-300 transition-colors font-medium"
                >
                  Resend OTP
                </button>
              </p>
            </>
          )}

          {/* ── Step 3: New Password ── */}
          {step === 'password' && (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-green-500/15 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-zinc-100">Set new password</h1>
                  <p className="text-zinc-500 text-sm">Choose a strong password for your account</p>
                </div>
              </div>
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="label">New password</label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      className="input pr-10"
                      placeholder="Min 8 chars, uppercase, number, symbol"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      required
                      autoFocus
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {/* Password strength hints */}
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {[
                      { label: '8+ chars', test: newPassword.length >= 8 },
                      { label: 'Uppercase', test: /[A-Z]/.test(newPassword) },
                      { label: 'Number', test: /[0-9]/.test(newPassword) },
                      { label: 'Symbol', test: /[^a-zA-Z0-9]/.test(newPassword) },
                    ].map(hint => (
                      <span key={hint.label} className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                        hint.test ? 'bg-green-500/15 border-green-500/30 text-green-400' : 'bg-zinc-800/50 border-zinc-700 text-zinc-500'
                      }`}>
                        {hint.test ? '✓' : '○'} {hint.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label">Confirm password</label>
                  <input
                    type="password"
                    className={`input ${confirmPassword && confirmPassword !== newPassword ? 'border-red-500/50' : ''}`}
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                  />
                  {confirmPassword && confirmPassword !== newPassword && (
                    <p className="text-red-400 text-xs mt-1">Passwords don't match</p>
                  )}
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary btn-md w-full">
                  {loading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Resetting...</> : 'Reset Password'}
                </button>
              </form>
            </>
          )}

          {/* ── Done ── */}
          {step === 'done' && (
            <div className="text-center py-4">
              <div className="w-16 h-16 rounded-full bg-green-500/15 border border-green-500/20 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-green-400" />
              </div>
              <h2 className="text-xl font-bold text-zinc-100 mb-2">Password reset!</h2>
              <p className="text-zinc-500 text-sm">Your password has been updated. Redirecting you to sign in...</p>
              <div className="mt-4 h-1 rounded-full bg-zinc-800 overflow-hidden">
                <div className="h-full bg-violet-600 rounded-full animate-[grow_3s_linear_forwards]" style={{ width: '0%', animation: 'grow 3s linear forwards' }} />
              </div>
            </div>
          )}

          {/* Back to login */}
          <p className="text-center text-zinc-500 text-sm mt-6">
            <Link to="/login" className="text-violet-400 hover:text-violet-300 transition-colors">← Back to sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
