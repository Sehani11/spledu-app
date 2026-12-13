'use client'

import { useState } from 'react'

import { AlertTriangle, CheckCircle2, ImageOff, Loader2, UserCheck } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { useAdminTutors, useCheckTutorAvailability } from '@/hooks/api/use-admin-tutors'
import { usePaymentProofUrl } from '@/hooks/api/use-payments'
import { type SessionData, useApproveSession, useRejectSession } from '@/hooks/api/use-sessions'

import {
  formatSessionDateLong,
  formatSessionTime,
  getSystemTimezone,
  getTimezoneAbbr,
} from '@/lib/utils/tz'

import { formatSessionType, getSessionStatusColor } from './session-utils'

const systemTz = getSystemTimezone()

interface SessionReviewDialogProps {
  session: SessionData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SessionReviewDialog({ session, open, onOpenChange }: SessionReviewDialogProps) {
  const [selectedTutorId, setSelectedTutorId] = useState<string>('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [showReject, setShowReject] = useState(false)

  const { data: signedProofUrl, isLoading: isProofLoading } = usePaymentProofUrl(
    session?.payment?.id ?? null,
    !!session?.payment?.proofUrl,
  )
  const { data: tutors, isLoading: tutorsLoading } = useAdminTutors()
  const approveSession = useApproveSession()
  const rejectSession = useRejectSession()

  // Derive the date/time/hours from the session for availability checking
  const sessionDate = session?.preferredDate
    ? new Date(session.preferredDate).toISOString().slice(0, 10)
    : null
  const sessionStartTime = session?.preferredTime ?? null
  const sessionHours = session?.hoursBooked ?? 1

  const { data: availabilityCheck, isLoading: availabilityLoading } = useCheckTutorAvailability({
    tutorId: selectedTutorId || null,
    date: sessionDate,
    startTime: sessionStartTime,
    hours: sessionHours,
  })

  if (!session) return null

  const isPending = session.status === 'PENDING'
  const isGeneralSession = session.sessionCategory === 'GENERAL'

  function handleAssign() {
    if (!session) return
    const tutorId = selectedTutorId || null
    if (!tutorId) return
    // For consultation sessions, block assignment if tutor has no availability for this slot
    if (isGeneralSession && availabilityCheck?.available === false) return

    approveSession.mutate(
      { sessionId: session.id, tutorId },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  function handleReject() {
    if (!session || !rejectionReason.trim()) return
    rejectSession.mutate(
      { sessionId: session.id, rejectionReason },
      {
        onSuccess: () => {
          setShowReject(false)
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setShowReject(false)
          setSelectedTutorId('')
        }
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Session Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Session Details */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">Learner</p>
              <p className="font-medium">{session.user?.fullName || 'Unknown'}</p>
              <p className="text-sm text-muted-foreground">{session.user?.email}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Session Type</p>
              <p className="font-medium">{formatSessionType(session.sessionType)}</p>
              <Badge variant="outline" className="mt-1 text-xs">
                {session.sessionCategory === 'GENERAL' ? 'Consultation' : 'Course'}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Preferred Date</p>
              <p className="font-medium">
                {formatSessionDateLong(session.preferredDate, systemTz)}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">
                Preferred Time{' '}
                <span className="text-xs font-normal text-muted-foreground/70">
                  ({getTimezoneAbbr(systemTz)})
                </span>
              </p>
              <p className="font-medium">{formatSessionTime(session.preferredTime, systemTz)}</p>
              {session.hoursBooked && (
                <p className="text-xs text-muted-foreground">{session.hoursBooked}h requested</p>
              )}
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <Badge className={getSessionStatusColor(session.status)}>
                {session.status === 'TUTOR_REVIEW' ? 'Awaiting Tutor' : session.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Requested</p>
              <p className="font-medium">
                {new Date(session.createdAt).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          {/* Course */}
          {session.programme && (
            <div>
              <p className="text-sm text-muted-foreground">Course</p>
              <p className="font-medium">{session.programme.title}</p>
            </div>
          )}

          {/* Assigned / Preferred Tutor */}
          {session.tutor && (
            <div>
              <p className="text-sm text-muted-foreground">Assigned Tutor</p>
              <p className="font-medium">{session.tutor.fullName}</p>
              <p className="text-xs text-muted-foreground">{session.tutor.email}</p>
            </div>
          )}
          {!session.tutor && session.preferredTutor && (
            <div>
              <p className="text-sm text-muted-foreground">Preferred Tutor</p>
              <p className="font-medium">{session.preferredTutor.fullName}</p>
            </div>
          )}

          {/* Notes */}
          {session.notes && (
            <div>
              <p className="mb-1 text-sm font-medium text-muted-foreground">Learner Notes</p>
              <div className="rounded-lg border bg-muted/50 p-4">
                <p className="text-sm text-foreground">{session.notes}</p>
              </div>
            </div>
          )}

          {/* Participants */}
          {session.sessionType === 'GROUP' && (
            <div>
              <p className="mb-1 text-sm font-medium text-muted-foreground">
                Participants ({session.participantEmails?.length ?? 0})
              </p>
              {session.participantEmails && session.participantEmails.length > 0 ? (
                <ul className="rounded-lg border bg-muted/50 divide-y text-sm">
                  {session.participantEmails.map((email, i) => (
                    <li key={i} className="px-4 py-2 text-foreground">{email}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground italic">No participants added</p>
              )}
            </div>
          )}
          {session.payment && (
            <div>
              <p className="mb-2 text-sm font-medium text-muted-foreground">Payment Proof</p>
              <div className="flex items-start gap-3">
                <Badge
                  className={
                    session.payment.status === 'APPROVED'
                      ? 'bg-green-100 text-green-700 border-green-200'
                      : session.payment.status === 'SUBMITTED'
                        ? 'bg-blue-100 text-blue-700 border-blue-200'
                        : session.payment.status === 'REJECTED'
                          ? 'bg-red-100 text-red-700 border-red-200'
                          : 'bg-amber-100 text-amber-700 border-amber-200'
                  }
                >
                  Payment {session.payment.status}
                </Badge>
                {session.payment.amount !== undefined && (
                  <span className="text-sm text-muted-foreground">
                    {session.payment.currency === "GBP" || !session.payment.currency
                      ? `£${session.payment.amount.toFixed(2)}`
                      : `${session.payment.currency} ${session.payment.amount.toFixed(2)}`}
                  </span>
                )}
              </div>
              {session.payment.proofUrl ? (
                <div className="mt-3">
                  {isProofLoading ? (
                    <div className="flex h-48 w-48 items-center justify-center rounded-lg border bg-gray-50">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : signedProofUrl ? (
                    <a
                      href={signedProofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={signedProofUrl}
                        alt="Payment proof"
                        className="h-48 w-auto rounded-lg border object-cover"
                      />
                    </a>
                  ) : (
                    <div className="flex h-48 w-48 flex-col items-center justify-center rounded-lg border bg-gray-50">
                      <ImageOff className="h-8 w-8 text-muted-foreground" />
                      <p className="mt-2 text-sm text-muted-foreground">
                        Failed to load proof image
                      </p>
                    </div>
                  )}
                  {signedProofUrl && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Click image to open full size
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground italic">
                  No payment proof uploaded yet.
                </p>
              )}
            </div>
          )}

          {/* Video Link */}
          {(session.status === 'APPROVED' || session.status === 'TUTOR_REVIEW') &&
            session.videoLink && (
              <div>
                <p className="mb-1 text-sm font-medium text-muted-foreground">Meeting Link</p>
                <a
                  href={session.videoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary underline break-all"
                >
                  {session.videoLink}
                </a>
              </div>
            )}

          {/* Rejection Reason */}
          {session.status === 'REJECTED' && session.rejectionReason && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-800">Rejection Reason</p>
              <p className="mt-1 text-sm text-red-700">{session.rejectionReason}</p>
            </div>
          )}

          {/* ── ADMIN ACTION: Assign tutor for PENDING sessions ── */}
          {isPending && !showReject && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-4">
              <div>
                <p className="text-sm font-medium text-amber-900">Assign a Tutor</p>
                <p className="mt-0.5 text-sm text-amber-700">
                  {isGeneralSession
                    ? 'Select a tutor to handle this consultation session request.'
                    : 'Select a tutor to handle this course session request.'}
                </p>
              </div>

              {session.payment && session.payment.status !== 'APPROVED' && (
                <div className="rounded-md border border-amber-300 bg-amber-100 px-3 py-2 text-sm text-amber-900">
                  Payment must be approved before assigning a tutor. Current payment status:{' '}
                  <span className="font-semibold">{session.payment.status}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-sm text-amber-900">Select Tutor</Label>
                <Select
                  value={selectedTutorId}
                  onValueChange={setSelectedTutorId}
                  disabled={tutorsLoading}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue
                      placeholder={tutorsLoading ? 'Loading tutors...' : 'Choose a tutor'}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {tutors?.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.fullName}
                        <span className="ml-2 text-xs text-muted-foreground">{t.email}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Availability indicator */}
                {selectedTutorId && (
                  <div className="flex items-center gap-1.5 mt-1">
                    {availabilityLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    ) : availabilityCheck?.available ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                        <span className="text-xs text-green-700">Available at this time</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        <span className="text-xs text-amber-800">
                          {availabilityCheck?.reason ?? 'Not available at this time'}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {approveSession.isError && (
                <Alert variant="destructive">
                  <AlertDescription>{approveSession.error.message}</AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={handleAssign}
                  disabled={
                    approveSession.isPending ||
                    !selectedTutorId ||
                    (isGeneralSession && availabilityCheck?.available === false) ||
                    (!!session.payment && session.payment.status !== 'APPROVED')
                  }
                >
                  {approveSession.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Assigning...
                    </>
                  ) : (
                    <>
                      <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                      Assign & Send to Tutor
                    </>
                  )}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setShowReject(true)}>
                  Reject
                </Button>
              </div>
            </div>
          )}

          {/* Reject form */}
          {isPending && showReject && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3">
              <p className="text-sm font-medium text-red-900">Reject this session</p>
              <textarea
                className="w-full rounded-md border border-red-200 bg-white p-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-red-400"
                rows={3}
                placeholder="Reason for rejection (min 10 characters)..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
              {rejectSession.isError && (
                <Alert variant="destructive">
                  <AlertDescription>{rejectSession.error.message}</AlertDescription>
                </Alert>
              )}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleReject}
                  disabled={rejectionReason.trim().length < 10 || rejectSession.isPending}
                >
                  {rejectSession.isPending ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Confirm Rejection
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowReject(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {session.status === 'TUTOR_REVIEW' && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4">
              <p className="text-sm font-medium text-indigo-800">With Tutor</p>
              <p className="mt-1 text-sm text-indigo-700">
                Payment approved. {session.tutor?.fullName ?? 'The assigned tutor'} is reviewing
                this session.
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
