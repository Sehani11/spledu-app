'use client'

import type { User } from '@/types'
import {
  Ban,
  Calendar,
  CheckCircle,
  Globe,
  Mail,
  Phone,
  Shield,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import UserBadge from '@/components/shared/UserBadge'

import { useUser } from '@/hooks/useUsers'

interface UserViewDialogProps {
  user: User | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground break-all">{value}</p>
      </div>
    </div>
  )
}

const COUNTRY_NAMES = new Intl.DisplayNames(['en'], { type: 'region' })

function countryName(code: string | null): string {
  if (!code) return '—'
  try {
    return COUNTRY_NAMES.of(code) ?? code
  } catch {
    return code
  }
}

const UserViewDialog = ({ user, open, onOpenChange }: UserViewDialogProps) => {
  const { data: detail, isLoading } = useUser(user?.id ?? '')

  const initials = user?.avatar ?? '?'
  const status = detail?.status ?? user?.status

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>User Details</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-4 py-2">
            <div className="flex items-center gap-4">
              <Skeleton className="h-14 w-14 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Separator />
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {/* Avatar + name header */}
            <div className="flex items-center gap-4">
              {detail?.profilePhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={detail.profilePhotoUrl}
                  alt={detail.name}
                  className="h-14 w-14 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
                  {initials}
                </div>
              )}
              <div>
                <p className="text-base font-semibold text-foreground">{detail?.name ?? user?.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <UserBadge role={detail?.role ?? user?.role ?? 'learner'} />
                  <Badge variant={status === 'active' ? 'active' : 'destructive'}>
                    {status === 'active' ? (
                      <CheckCircle className="mr-1 h-3 w-3" />
                    ) : (
                      <Ban className="mr-1 h-3 w-3" />
                    )}
                    {status === 'active' ? 'Active' : 'Deactivated'}
                  </Badge>
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <InfoRow icon={Mail} label="Email" value={detail?.email ?? user?.email ?? '—'} />
              <InfoRow
                icon={Phone}
                label="Phone"
                value={detail?.phone ?? '—'}
              />
              <InfoRow
                icon={Globe}
                label="Country"
                value={countryName(detail?.countryCode ?? null)}
              />
              <InfoRow
                icon={Shield}
                label="Role"
                value={
                  <span className="capitalize">
                    {(detail?.role ?? user?.role ?? '—').replace('_', ' ')}
                  </span>
                }
              />
              <InfoRow
                icon={Calendar}
                label="Joined"
                value={
                  detail?.joinedAt || user?.joinedAt
                    ? new Date(detail?.joinedAt ?? user!.joinedAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : '—'
                }
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default UserViewDialog
