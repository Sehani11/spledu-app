'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRecaptcha } from '@/hooks/use-recaptcha'
import { useForm } from 'react-hook-form'

import { forgotPassword } from '@/actions/auth'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { type ForgotPasswordFormData, forgotPasswordSchema } from '@/lib/validations/auth'

export const ForgotPasswordForm = () => {
  const [isPending, startTransition] = useTransition()
  const [success, setSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const { executeRecaptcha } = useRecaptcha()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  function onSubmit(data: ForgotPasswordFormData) {
    startTransition(async () => {
      const token = executeRecaptcha ? await executeRecaptcha('forgot_password') : undefined
      const result = await forgotPassword({ data, recaptchaToken: token })
      if (result.success) {
        setSuccess(true)
        setSuccessMessage(result.message)
      }
    })
  }

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <h2 className="heading-7">Forgot your password?</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </p>
      </div>

      {success ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-md bg-green-50 p-3 body-text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            <p>{successMessage}</p>
          </div>
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 body-text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                {...register('email')}
              />
              {errors.email && (
                <p className="body-text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? 'Sending...' : 'Send Reset Link'}
            </Button>
          </form>
          <Link
            href="/login"
            className="mt-4 flex items-center justify-center gap-2 body-text-sm text-muted-foreground hover:text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </>
      )}
    </AuthLayout>
  )
}
