'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

import { useSession } from '@/providers/AuthProvider'
import { zodResolver } from '@hookform/resolvers/zod'
import { Calendar, KeyRound, Lock, Mail, Pencil, Phone, Shield, X } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'

import { ProfilePhotoUpload } from '@/components/profile/ProfilePhotoUpload'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PageHeader } from '@/components/shared/PageHeader'
import UserBadge from '@/components/shared/UserBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

import { useCurrentUser, useUpdateProfile } from '@/hooks/api/use-users'

import { createClient } from '@/lib/supabase/client'

const profileSchema = z.object({
  fullName: z.string().min(1, 'Name is required').max(100),
  phone: z
    .string()
    .min(7, 'Phone number must be at least 7 characters')
    .max(20, 'Phone number too long')
    .regex(/^[+\d\s\-()]*$/, 'Please enter a valid phone number'),
})

type ProfileFormValues = z.infer<typeof profileSchema>

function getInitials(name: string): string {
  if (!name) return '?'
  return name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
  })
}

export default function ProfilePage() {
  const { session, status } = useSession()
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [isPasswordResetting, setIsPasswordResetting] = useState(false)

  const { data: profile, isLoading: profileLoading } = useCurrentUser(status === 'authenticated')
  const updateMutation = useUpdateProfile()

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: '',
      phone: '',
    },
  })

  // Redirect if unauthenticated
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login')
  }, [status, router])

  // Populate form when profile data loads
  useEffect(() => {
    if (profile) {
      form.reset({
        fullName: profile.fullName,
        phone: profile.phone || '',
      })
    }
  }, [profile, form])

  if (status === 'loading' || !session) return <LoadingSpinner />

  async function onSubmit(data: ProfileFormValues) {
    const payload: { fullName?: string; phone?: string | null } = {}

    if (data.fullName !== profile?.fullName) {
      payload.fullName = data.fullName
    }

    if (data.phone !== profile?.phone) {
      payload.phone = data.phone
    }

    if (Object.keys(payload).length === 0) {
      setIsEditing(false)
      return
    }

    updateMutation.mutate(payload, {
      onSuccess: async () => {
        toast.success('Profile updated')
        setIsEditing(false)

        // Sync name change to Supabase user_metadata so AuthProvider picks it up
        if (payload.fullName) {
          const supabase = createClient()
          await supabase.auth.updateUser({
            data: { full_name: payload.fullName },
          })
        }
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  function handleCancel() {
    form.reset({
      fullName: profile?.fullName || '',
      phone: profile?.phone || '',
    })
    setIsEditing(false)
  }

  async function handleAvatarChange(newPhotoUrl: string | null) {
    // Sync avatar URL to Supabase user_metadata so AuthProvider picks it up
    const supabase = createClient()
    await supabase.auth.updateUser({
      data: { avatar_url: newPhotoUrl || '' },
    })
  }

  async function handlePasswordReset() {
    if (!profile?.email) return
    setIsPasswordResetting(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) {
        toast.error('Failed to send password reset email')
      } else {
        toast.success('Password reset email sent — check your inbox')
      }
    } finally {
      setIsPasswordResetting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 lg:py-12">
      <PageHeader
        title="My Profile"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Profile' }]}
      />

      <Card className="mt-8 gap-0 py-0">
        <CardHeader className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4 sm:gap-6">
              {profileLoading ? (
                <Skeleton className="h-24 w-24 rounded-full" />
              ) : (
                <ProfilePhotoUpload
                  currentPhotoUrl={profile?.profilePhotoUrl ?? null}
                  fallbackInitials={profile ? getInitials(profile.fullName) : '?'}
                  onAvatarChange={handleAvatarChange}
                />
              )}
              <div>
                {profileLoading ? (
                  <>
                    <Skeleton className="mb-2 h-6 w-40" />
                    <Skeleton className="h-5 w-20" />
                  </>
                ) : (
                  <>
                    <CardTitle className="text-xl">{profile?.fullName}</CardTitle>
                    <UserBadge role={profile?.role?.toLowerCase().replace('_', ' ')} />
                  </>
                )}
              </div>
            </div>

            {!isEditing && !profileLoading && (
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                <Pencil className="mr-1.5 h-4 w-4" />
                Edit
              </Button>
            )}
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="p-6">
          {profileLoading ? (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isEditing ? (
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
              <div>
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" {...form.register('fullName')} className="mt-1.5" />
                {form.formState.errors.fullName && (
                  <p className="mt-1 text-sm text-destructive">
                    {form.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="email" className="flex items-center gap-1.5">
                  Email
                  <Lock className="h-3 w-3 text-muted-foreground" />
                </Label>
                <Input
                  id="email"
                  value={profile?.email || ''}
                  disabled
                  className="mt-1.5 bg-muted"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Email cannot be changed from here
                </p>
              </div>

              <div>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  {...form.register('phone')}
                  placeholder="e.g. +94 77 123 4567"
                  className="mt-1.5"
                />
                {form.formState.errors.phone && (
                  <p className="mt-1 text-sm text-destructive">
                    {form.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleCancel}
                  disabled={updateMutation.isPending}
                >
                  <X className="mr-1.5 h-4 w-4" />
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-foreground">{profile?.email}</p>
                    <Lock className="h-3 w-3 text-muted-foreground" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="text-sm font-medium text-foreground">
                    {profile?.phone || 'Not set'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Account Type</p>
                  <p className="text-sm font-medium capitalize text-foreground">
                    {profile?.role?.toLowerCase().replace('_', ' ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Member Since</p>
                  <p className="text-sm font-medium text-foreground">
                    {profile?.createdAt ? formatDate(profile.createdAt) : '—'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6 gap-0 py-0">
        <CardHeader className="p-6">
          <CardTitle className="text-base">Security</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-foreground">Password</p>
                <p className="text-xs text-muted-foreground">
                  Send a password reset link to your email
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={isPasswordResetting}
              onClick={handlePasswordReset}
            >
              {isPasswordResetting ? 'Sending...' : 'Reset Password'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
