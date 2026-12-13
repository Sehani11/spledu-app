'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { AlertCircle, CheckCircle, Clock, CreditCard, Globe, RotateCcw, Upload, XCircle } from 'lucide-react'

import { TablePagination } from '@/components/shared/TablePagination'
import { TableSearchInput } from '@/components/shared/TableSearchInput'
import { TableRefreshButton } from '@/components/shared/TableRefreshButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

import { type PaymentData, useUserPayments } from '@/hooks/api/use-payments'
import { useDebounce } from '@/hooks/useDebounce'

import { PAGE_SIZE } from '@/lib/constants/pagination'
import { formatCurrency } from '@/lib/utils/currency'

import { PaymentDetailDialog } from './PaymentDetailDialog'
import { getStatusColor, getStatusLabel } from './payment-status-utils'

function getStatusIcon(status: PaymentData['status']) {
  switch (status) {
    case 'PENDING':
      return <Clock className="h-5 w-5 text-gray-500" />
    case 'SUBMITTED':
      return <Clock className="h-5 w-5 text-amber-500" />
    case 'APPROVED':
      return <CheckCircle className="h-5 w-5 text-green-600" />
    case 'REJECTED':
      return <XCircle className="h-5 w-5 text-red-500" />
    case 'REFUNDED':
      return <RotateCcw className="h-5 w-5 text-purple-500" />
  }
}

function PaymentCard({
  payment,
  onViewDetails,
}: {
  payment: PaymentData
  onViewDetails: () => void
}) {
  const router = useRouter()

  return (
    <Card
      className="cursor-pointer transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 outline-none"
      onClick={onViewDetails}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onViewDetails()
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`View payment details for ${payment.programme?.title || 'Course'} — ${formatCurrency(payment.amount, payment.currency)} — ${getStatusLabel(payment.status)}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            {getStatusIcon(payment.status)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="body-text-sm font-semibold text-foreground truncate">
                  {payment.programme?.title || 'Course'}
                </h4>
                <p className="body-text-xs text-muted-foreground">
                  {new Date(payment.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className="body-text-sm font-bold text-foreground">
                  {formatCurrency(payment.amount, payment.currency)}
                </span>
                <Badge className={getStatusColor(payment.status)}>
                  {getStatusLabel(payment.status)}
                </Badge>
              </div>
            </div>

            {/* Method indicator for gateway payments */}
            {payment.method === 'PAYMENT_GATEWAY' && (
              <div className="mt-1.5 flex items-center gap-1">
                <Globe className="h-3 w-3 text-muted-foreground" />
                <span className="body-text-xs text-muted-foreground">
                  Paid online{payment.gatewayProvider ? ` via ${payment.gatewayProvider}` : ''}
                </span>
              </div>
            )}

            {/* Status-specific messaging */}
            {payment.status === 'SUBMITTED' && payment.method === 'MANUAL' && (
              <p className="mt-2 body-text-xs text-amber-700">
                We&apos;ve received your payment proof and will review it shortly
              </p>
            )}

            {payment.status === 'SUBMITTED' && payment.method === 'PAYMENT_GATEWAY' && (
              <p className="mt-2 body-text-xs text-amber-700">Your payment is being processed</p>
            )}

            {payment.status === 'REJECTED' && payment.rejectionReason && (
              <div className="mt-2 rounded-md bg-red-50 p-2">
                <p className="body-text-xs text-red-700">{payment.rejectionReason}</p>
              </div>
            )}

            {/* What the learner tried to book when a gateway payment didn't go through */}
            {payment.bookingAttempt &&
              (payment.status === 'REJECTED' || payment.status === 'SUBMITTED') && (
                <p className="mt-2 body-text-xs text-muted-foreground">
                  {payment.status === 'REJECTED'
                    ? 'Booking not completed: '
                    : 'Booking pending payment: '}
                  {payment.bookingAttempt.label}
                </p>
              )}

            {/* Action buttons — only for manual payments that need proof */}
            {payment.method === 'MANUAL' &&
              (payment.status === 'PENDING' || payment.status === 'REJECTED') && (
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant={payment.status === 'REJECTED' ? 'destructive' : 'outline'}
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push(`/payments?paymentId=${payment.id}`)
                    }}
                  >
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                    {payment.status === 'REJECTED' ? 'Re-upload Proof' : 'Upload Proof'}
                  </Button>
                </div>
              )}

          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function PaymentListSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <Card key={i}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-5 w-20" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function PaymentHistoryList() {
  const [page, setPage] = useState(1)
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 350)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  const { data, isLoading, isError, refetch, isFetching } = useUserPayments(
    { search: debouncedSearch, sortOrder },
    page,
    PAGE_SIZE
  )
  const payments = data?.items ?? []
  const pagination = data?.pagination

  function handleSearchChange(val: string) {
    setSearch(val)
    setPage(1)
  }

  function handleSortToggle() {
    setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))
    setPage(1)
  }

  if (isLoading) {
    return <PaymentListSkeleton />
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive" />
          <h3 className="text-lg font-semibold text-foreground">Something went wrong</h3>
          <p className="mt-2 text-muted-foreground">
            We couldn&apos;t load your payments. Please try refreshing the page.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      {/* Search, sort, and reload controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center mb-4">
        <TableSearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder="Search payments..."
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleSortToggle}
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted transition-colors whitespace-nowrap"
            title={`Sort by date: ${sortOrder === 'desc' ? 'newest first' : 'oldest first'}`}
          >
            {sortOrder === 'desc' ? '↓ Created Last' : '↑ Created First'}
          </button>
          <TableRefreshButton
            onRefetch={refetch}
            isFetching={isFetching}
            title="Reload payments"
          />
        </div>
      </div>

      {payments.length === 0 && page === 1 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CreditCard className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold text-foreground">
              {debouncedSearch ? 'No payments found' : 'No payments yet'}
            </h3>
            <p className="mt-2 text-muted-foreground">
              {debouncedSearch
                ? `No payments match "${debouncedSearch}".`
                : 'Browse our courses to get started on your learning journey.'}
            </p>
            {!debouncedSearch && (
              <Button asChild variant="outline" className="mt-4">
                <Link href="/programmes">Browse Courses</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {payments.map((payment) => (
              <PaymentCard
                key={payment.id}
                payment={payment}
                onViewDetails={() => setSelectedPaymentId(payment.id)}
              />
            ))}
          </div>

          <TablePagination
            page={pagination?.page ?? 1}
            pageCount={pagination?.pageCount ?? 1}
            from={pagination ? (pagination.page - 1) * pagination.pageSize + 1 : 0}
            to={pagination ? Math.min(pagination.page * pagination.pageSize, pagination.total) : 0}
            total={pagination?.total ?? 0}
            onPageChange={setPage}
          />
        </>
      )}

      <PaymentDetailDialog
        paymentId={selectedPaymentId}
        open={!!selectedPaymentId}
        onOpenChange={(open) => {
          if (!open) setSelectedPaymentId(null)
        }}
      />
    </>
  )
}
