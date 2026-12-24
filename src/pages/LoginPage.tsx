import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Phone } from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/AuthContext'
import { supabase } from '@/lib/supabase'

const INDIAN_E164_REGEX = /^\+91[6-9]\d{9}$/

export function LoginPage() {
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()
  const { signIn, signInWithGoogle, isConfigured } = useAuth()

  const [mode, setMode] = useState<'email' | 'phone'>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Phone OTP state
  const [phoneDigits, setPhoneDigits] = useState('')
  const [otpStep, setOtpStep] = useState<'phone' | 'code'>('phone')
  const [otpCode, setOtpCode] = useState('')
  const [consentStorePhone, setConsentStorePhone] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(0)

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const apiBase = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
  const phoneOtpEnabled = import.meta.env.VITE_ENABLE_PHONE_OTP === 'true'

  useEffect(() => {
    if (resendSeconds <= 0) return
    const timer = window.setInterval(() => {
      setResendSeconds((s) => (s > 0 ? s - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendSeconds])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!email.trim() || !password) {
      setError('Please enter both email and password.')
      return
    }
    setSubmitting(true)
    const { error: authError } = await signIn(email, password)
    setSubmitting(false)
    if (authError) {
      setError(authError)
      return
    }
    setSuccess('Signed in! Redirecting...')
    navigate('/app')
  }

  const handleGoogleSignIn = async () => {
    if (!isConfigured) return
    setError(null)
    setSuccess(null)
    setGoogleLoading(true)
    const { error: googleError } = await signInWithGoogle()
    setGoogleLoading(false)
    if (googleError) {
      setError(googleError)
    }
  }

  const handleSendOtp = async (e?: FormEvent) => {
    e?.preventDefault()
    setError(null)
    setSuccess(null)
    const fullPhone = `+91${phoneDigits.trim()}`
    if (!INDIAN_E164_REGEX.test(fullPhone)) {
      setError('Enter a valid 10-digit Indian mobile number starting with 6-9.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch(`${apiBase}/v1/auth/otp/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone }),
      })
      const data = (await res.json()) as { error?: { code?: string; message?: string } }
      if (!res.ok) {
        if (res.status === 429) {
          setError('Too many OTP requests. Please wait 10 minutes before trying again.')
        } else {
          setError(data.error?.message ?? 'Failed to send OTP.')
        }
        return
      }
      setOtpStep('code')
      setResendSeconds(30)
      setSuccess('Verification code sent via SMS.')
    } catch {
      setError('Unable to reach OTP service. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const fullPhone = `+91${phoneDigits.trim()}`
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Enter the 6-digit verification code.')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch(`${apiBase}/v1/auth/otp/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: fullPhone,
          code: otpCode.trim(),
          ...(consentStorePhone
            ? {
                consent: {
                  granted: true,
                  textVersion: 'v1',
                  grantedAt: new Date().toISOString(),
                },
              }
            : {}),
        }),
      })
      const data = (await res.json()) as {
        data?: { ticket?: string }
        error?: { code?: string; message?: string }
      }
      if (!res.ok) {
        if (res.status === 429) {
          setError('Too many verification attempts. Please wait 10 minutes.')
        } else if (data.error?.code === 'OTP_INVALID_OR_EXPIRED') {
          setError('Wrong or expired verification code. Please check and try again.')
        } else {
          setError(data.error?.message ?? 'Verification failed.')
        }
        return
      }
      if (supabase && data.data?.ticket) {
        const exchangeRes = await fetch(`${apiBase}/v1/auth/otp/exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticket: data.data.ticket, phone: fullPhone }),
        })
        const exchangeData = (await exchangeRes.json()) as {
          data?: { access_token?: string; refresh_token?: string }
          error?: { message?: string }
        }
        if (
          !exchangeRes.ok ||
          !exchangeData.data?.access_token ||
          !exchangeData.data?.refresh_token
        ) {
          setError(exchangeData.error?.message ?? 'Failed to complete sign-in.')
          return
        }
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: exchangeData.data.access_token,
          refresh_token: exchangeData.data.refresh_token,
        })
        if (sessionErr) {
          setError(sessionErr.message)
          return
        }
      }
      setSuccess('Phone verified! Signing you in...')
      navigate('/app')
    } catch {
      setError('Unable to verify code. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-12 dark:bg-slate-950">
      {/* Subtle animated mesh gradient background */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,_rgba(20,184,166,0.18),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(59,130,246,0.16),_transparent_50%)] ${
          shouldReduceMotion ? '' : 'motion-safe:animate-pulse'
        }`}
      />

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="w-full max-w-md space-y-6"
      >
        <div className="flex justify-center">
          <Link to="/">
            <Logo />
          </Link>
        </div>

        <Card className="border-slate-200/80 bg-white/75 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 dark:backdrop-blur-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-xl dark:text-white">Sign in to KaryaSetu</CardTitle>
            <CardDescription className="dark:text-slate-400">
              Access your workspace tasks, docs, and channels
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isConfigured && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
                Supabase is not configured. Add{' '}
                <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono">.env.local</code>, or{' '}
                <Link to="/app" className="font-semibold underline">
                  continue in Demo Mode
                </Link>
                .
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-800 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!isConfigured || googleLoading}
              title={
                !isConfigured
                  ? 'Supabase is not configured in this environment.'
                  : 'Continue with Google'
              }
              onClick={handleGoogleSignIn}
            >
              {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
            </Button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-white/10" />
              <span className="mx-3 shrink text-xs text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200 dark:border-white/10" />
            </div>

            {phoneOtpEnabled && (
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/70">
                <button
                  type="button"
                  onClick={() => {
                    setMode('email')
                    setError(null)
                    setSuccess(null)
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'email'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Email & Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('phone')
                    setError(null)
                    setSuccess(null)
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'phone'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Phone className="h-3 w-3" />
                  Phone OTP
                </button>
              </div>
            )}

            {mode === 'email' ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Work Email
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="arjun@company.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      Password
                    </label>
                    <Link to="/forgot-password" className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400">
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign in'}
                </Button>
              </form>
            ) : otpStep === 'phone' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-phone" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Mobile Number
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 items-center rounded-lg border border-[rgba(148,163,184,0.3)] bg-slate-100 px-3 text-sm font-medium text-slate-700 dark:border-white/15 dark:bg-slate-800 dark:text-slate-200">
                      +91
                    </span>
                    <Input
                      id="login-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="9876543210"
                      value={phoneDigits}
                      onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      required
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    We use your number only to send a login code.
                  </p>
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={consentStorePhone}
                    onChange={(e) => setConsentStorePhone(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>Store my phone number in my profile (optional)</span>
                </label>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Sending code...' : 'Send OTP'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-otp" className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    6-Digit Verification Code
                  </label>
                  <Input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Verifying...' : 'Verify & Sign in'}
                </Button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('phone')
                      setOtpCode('')
                      setError(null)
                    }}
                    className="text-slate-500 hover:underline dark:text-slate-400"
                  >
                    Change number
                  </button>
                  <button
                    type="button"
                    disabled={resendSeconds > 0 || submitting}
                    onClick={() => handleSendOtp()}
                    className="font-medium text-teal-700 hover:underline disabled:opacity-50 dark:text-teal-400"
                  >
                    {resendSeconds > 0 ? `Resend code (${resendSeconds}s)` : 'Resend code'}
                  </button>
                </div>
              </form>
            )}

            <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="font-medium text-teal-700 hover:underline dark:text-teal-400">
                Create workspace
              </Link>
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
