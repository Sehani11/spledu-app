'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'

import { register as registerAction } from '@/actions/auth'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, ChevronsUpDown, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'

import { AuthLayout } from '@/components/auth/AuthLayout'
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { useRecaptcha } from '@/hooks/use-recaptcha'

import { type RegisterFormData, registerSchema } from '@/lib/validations/auth'
import { COUNTRIES } from '@/lib/constants/country'

export const RegisterForm = () => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [serverError, setServerError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [countryOpen, setCountryOpen] = useState(false)
  const { executeRecaptcha } = useRecaptcha()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      countryCode: '',
      password: '',
      confirmPassword: '',
    },
  })

  const selectedCountry = watch('countryCode')

  function onSubmit(data: RegisterFormData) {
    setServerError(null)
    startTransition(async () => {
      const token = executeRecaptcha ? await executeRecaptcha('register') : undefined
      const result = await registerAction({ data, recaptchaToken: token })
      if (result.success && result.redirectTo) {
        toast.success(result.message)
        router.push(result.redirectTo)
      } else if (!result.success) {
        setServerError(result.message)
        if (result.message) {
          toast.error(result.message)
        }
      }
    })
  }

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <h2 className="heading-7">Create an account</h2>
        <p className="mt-1 text-sm text-muted-foreground">Fill in your details to get started</p>
      </div>

      <GoogleSignInButton />

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center body-text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">or</span>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-1" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Full Name</Label>
          <Input id="fullName" placeholder="John Smith" {...register('fullName')} />
          <p className="body-text-xs text-destructive min-h-[1rem]">{errors.fullName?.message ?? ''}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
          <p className="body-text-xs text-destructive min-h-[1rem]">{errors.email?.message ?? ''}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Phone Number</Label>
          <Input id="phone" type="tel" placeholder="e.g. +44 7911 123456" {...register('phone')} />
          <p className="body-text-xs text-destructive min-h-[1rem]">{errors.phone?.message ?? ''}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Country</Label>
          <Popover open={countryOpen} onOpenChange={setCountryOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-expanded={countryOpen}
                className="w-full justify-between font-normal"
              >
                {selectedCountry
                  ? COUNTRIES.find((c) => c.code === selectedCountry)?.name
                  : 'Select your country'}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
              <Command>
                <CommandInput placeholder="Search country..." />
                <CommandList>
                  <CommandEmpty>No country found.</CommandEmpty>
                  <CommandGroup>
                    {COUNTRIES.map((c) => (
                      <CommandItem
                        key={c.code}
                        value={c.name}
                        onSelect={() => {
                          setValue('countryCode', c.code, { shouldValidate: true })
                          setCountryOpen(false)
                        }}
                      >
                        <Check
                          className={`mr-2 h-4 w-4 ${selectedCountry === c.code ? 'opacity-100' : 'opacity-0'}`}
                        />
                        {c.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <p className="body-text-xs text-destructive min-h-[1rem]">{errors.countryCode?.message ?? ''}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="At least 8 characters"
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
          <p className="body-text-xs min-h-[1rem] text-destructive">{errors.password?.message ?? ''}</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Confirm your password"
              className="pr-10"
              {...register('confirmPassword')}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className="body-text-xs text-destructive min-h-[1rem]">{errors.confirmPassword?.message ?? ''}</p>
        </div>
        {serverError && !errors.email && (
          <p className="body-text-sm text-destructive">{serverError}</p>
        )}
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? 'Creating account...' : 'Create Account'}
        </Button>
      </form>
      <p className="mt-4 text-center body-text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign In
        </Link>
      </p>
    </AuthLayout>
  )
}
