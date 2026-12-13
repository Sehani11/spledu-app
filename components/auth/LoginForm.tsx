'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'

import { resendVerification, verifyRecaptcha } from '@/actions/auth'
import { useSession } from '@/providers/AuthProvider'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { useRecaptcha } from '@/hooks/use-recaptcha'

import { DB_ROLES, isAdminRole } from '@/lib/constants/permissions'

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormData = z.infer<typeof loginSchema>

export const LoginForm = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signIn } = useSession()
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [isResending, startResendTransition] = useTransition()
  const { executeRecaptcha } = useRecaptcha()
  const [resendSuccess, setResendSuccess] = useState(false)
  const [resendMessage, setResendMessage] = useState('')

  const verified = searchParams.get('verified')
  const oauthError = searchParams.get('error')
  const passwordReset = searchParams.get('reset')

  useEffect(() => {
    if (verified === 'true') {
      toast.success('Email verified! You can now sign in.')
    }
    if (oauthError === 'oauth_failed') {
      toast.error('Google sign-in failed. Please try again.')
    }
    if (passwordReset === 'true') {
      toast.success('Password reset successful. Please sign in with your new password.')
    }
  }, [verified, oauthError, passwordReset])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setUnverifiedEmail(null)
    try {
      // Verify reCAPTCHA before attempting sign-in
      if (executeRecaptcha) {
        const token = await executeRecaptcha('login')
        const captchaResult = await verifyRecaptcha({ token, action: 'login' })
        if (!captchaResult.success) {
          toast.error(captchaResult.message)
          setIsLoading(false)
          return
        }
      }

      const result = await signIn(data.email, data.password)
      if (result.session) {
        toast.success(`Welcome back, ${result.session.user.name}!`)
        const role = result.session.user.dbRole
        if (isAdminRole(role)) {
          router.push('/admin')
        } else if (role === DB_ROLES.TUTOR) {
          router.push('/tutor/dashboard')
        } else {
          router.push('/dashboard')
        }
      } else if (result.error === 'email_not_verified') {
        setUnverifiedEmail(data.email)
      } else if (result.error === 'account_deactivated') {
        toast.error('Your account has been deactivated. Please contact support.')
      } else {
        toast.error('Invalid email or password')
      }
    } catch {
      toast.error('Invalid email or password')
    } finally {
      setIsLoading(false)
    }
  }

  function handleResendVerification() {
    if (!unverifiedEmail) return
    startResendTransition(async () => {
      const result = await resendVerification({ data: { email: unverifiedEmail } })
      if (result.success) {
        setResendSuccess(true)
        setResendMessage(result.message)
      }
    })
  }

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <h2 className="heading-7">Welcome back</h2>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to your SPL Education & Training account</p>
      </div>

      {verified === 'true' && (
        <div className="mb-4 flex items-center gap-2 rounded-md bg-green-50 p-3 body-text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <p>Email verified successfully! You can now sign in.</p>
        </div>
      )}

      <GoogleSignInButton />

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center body-text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">or</span>
        </div>
      </div>

      {unverifiedEmail && (
        <div className="mb-4 space-y-3 rounded-md bg-amber-50 p-4 body-text-sm text-amber-800">
          <p className="font-medium">Email verification required</p>
          <p>
            Please verify your email address before signing in. Check your inbox for the
            verification link.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isResending}
            className="w-full"
            onClick={handleResendVerification}
          >
            {isResending ? 'Sending...' : 'Resend verification email'}
          </Button>
          {resendSuccess && <p className="text-green-700">{resendMessage}</p>}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
          {errors.email && (
            <p className="body-text-xs text-destructive">{errors.email.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              className="pr-10"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="body-text-xs text-destructive">{errors.password.message}</p>
          )}
          <Link
            href="/forgot-password"
            className="self-end body-text-xs text-muted-foreground hover:text-primary hover:underline"
          >
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>
      <p className="mt-4 text-center body-text-sm text-muted-foreground">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Register
        </Link>
      </p>
    </AuthLayout>
  )
}
