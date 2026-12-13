import type { PaymentData } from '@/hooks/api/use-payments'

export function getStatusLabel(status: PaymentData['status']) {
  switch (status) {
    case 'PENDING':
      return 'Pending'
    case 'SUBMITTED':
      return 'Pending Review'
    case 'APPROVED':
      return 'Approved'
    case 'REJECTED':
      return 'Rejected'
    case 'REFUNDED':
      return 'Refunded'
  }
}

export function getStatusColor(status: PaymentData['status']) {
  switch (status) {
    case 'APPROVED':
      return 'bg-green-100 text-green-800 border-green-200'
    case 'REJECTED':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'SUBMITTED':
      return 'bg-blue-100 text-blue-800 border-blue-200'
    case 'REFUNDED':
      return 'bg-purple-100 text-purple-800 border-purple-200'
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200'
  }
}
