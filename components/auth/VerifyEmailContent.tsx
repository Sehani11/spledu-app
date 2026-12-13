'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'

import { resendVerification } from '@/actions/auth'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { type ResendVerificationFormData, resendVerificationSchema } from '@/lib/validations/auth'

export function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')
  const [isPending, startTransition] = useTransition()
  const [success, setSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResendVerificationFormData>({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: { email: '' },
  })

  const isExpired = error === 'expired'
  const isInvalid = error === 'invalid'
  const hasError = isExpired || isInvalid

  function onSubmit(data: ResendVerificationFormData) {
    startTransition(async () => {
      const result = await resendVerification({ data })
      if (result.success) {
        setSuccess(true)
        setSuccessMessage(result.message)
      }
    })
  }

  return (
    <AuthLayout>
      <div className="mb-6 flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full ${
            hasError ? 'bg-destructive/10' : 'bg-primary/10'
          }`}
        >
          {hasError ? (
            <AlertCircle className="h-8 w-8 text-destructive" />
          ) : (
            <Mail className="h-8 w-8 text-primary" />
          )}
        </div>
        <div>
          <h2 className="heading-7">
            {hasError ? 'Verification Failed' : 'Check your email'}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isExpired &&
              'Your verification link has expired. Enter your email below to get a new one.'}
            {isInvalid &&
              'The verification link is invalid. Enter your email below to get a new one.'}
            {!hasError &&
              "We've sent a verification link to your email address. Please click the link to verify your account."}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {success && (
          <div className="flex items-center gap-2 rounded-md bg-green-50 p-3 body-text-sm text-green-700">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            <p>{successMessage}</p>
          </div>
        )}

        {(hasError || !success) && (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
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
              {isPending ? 'Sending...' : 'Resend verification email'}
            </Button>
          </form>
        )}

        {!hasError && (
          <p className="body-text-sm text-muted-foreground">
            Didn&apos;t receive the email? Check your spam folder or use the form above to resend.
          </p>
        )}

        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to Sign In</Link>
        </Button>
      </div>
    </AuthLayout>
  )
}
