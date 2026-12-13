'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { useRecaptcha } from '@/hooks/use-recaptcha'
import { useForm } from 'react-hook-form'

import { resetPassword } from '@/actions/auth'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { createClient } from '@/lib/supabase/client'
import { type ResetPasswordFormData, resetPasswordSchema } from '@/lib/validations/auth'

export const ResetPasswordForm = () => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [recoveryReady, setRecoveryReady] = useState(false)
  const [checkingRecovery, setCheckingRecovery] = useState(true)
  const [success, setSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [serverError, setServerError] = useState<string | null>(null)
  const { executeRecaptcha } = useRecaptcha()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  useEffect(() => {
    const supabase = createClient()
    let fallbackTimer: ReturnType<typeof setTimeout>

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        clearTimeout(fallbackTimer)
        setRecoveryReady(true)
        setCheckingRecovery(false)
      }
    })

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setRecoveryReady(true)
        setCheckingRecovery(false)
      } else {
        fallbackTimer = setTimeout(() => {
          setCheckingRecovery(false)
        }, 1500)
      }
    })

    return () => {
      clearTimeout(fallbackTimer)
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => {
        router.push('/login?reset=true')
      }, 2000)
      return () => clearTimeout(timer)
    }
  }, [success, router])

  function onSubmit(data: ResetPasswordFormData) {
    setServerError(null)
    startTransition(async () => {
      const token = executeRecaptcha ? await executeRecaptcha('reset_password') : undefined
      const result = await resetPassword({ data, recaptchaToken: token })
      if (result.success) {
        setSuccess(true)
        setSuccessMessage(result.message)
      } else {
        setServerError(result.message)
      }
    })
  }

  if (checkingRecovery) {
    return (
      <AuthLayout>
        <p className="body-text-sm text-muted-foreground">Verifying reset link...</p>
      </AuthLayout>
    )
  }

  if (!recoveryReady && !success) {
    return (
      <AuthLayout>
        <div className="mb-6 text-center lg:text-left">
          <h2 className="heading-7">Invalid or Expired Link</h2>
        </div>
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 body-text-sm text-destructive">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <p>This password reset link is invalid or has expired.</p>
          </div>
          <Button asChild className="w-full">
            <Link href="/forgot-password">Request a New Reset Link</Link>
          </Button>
          <Link
            href="/login"
            className="block text-center body-text-sm text-muted-foreground hover:text-primary hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <h2 className="heading-7">Reset your password</h2>
        <p className="mt-1 text-sm text-muted-foreground">Enter your new password below.</p>
      </div>

      {success ? (
        <div className="flex items-center gap-2 rounded-md bg-green-50 p-3 body-text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <p>{successMessage}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">New Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter new password"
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
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="Confirm new password"
                className="pr-10"
                {...register('confirmPassword')}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="body-text-xs text-destructive">{errors.confirmPassword.message}</p>
            )}
          </div>
          {serverError && <p className="body-text-sm text-destructive">{serverError}</p>}
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Resetting...' : 'Reset Password'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
