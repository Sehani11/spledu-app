export function getStatusColor(status: string) {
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

/**
 * Label for the "Programme" column. Programme payments show the course title;
 * consultation (non-programme) payments show their session type instead of a dash.
 */
export function getPaymentSubjectLabel(payment: {
  programme?: { title: string } | null
  sessionType?: 'ONE_ON_ONE' | 'GROUP' | null
}): string {
  if (payment.programme?.title) return payment.programme.title
  if (payment.sessionType === 'GROUP') return 'Consultation (Group)'
  if (payment.sessionType === 'ONE_ON_ONE') return 'Consultation (Individual)'
  return 'Consultation'
}

/**
 * Label for the "Method" column. Zero-amount payments are auto-approved with
 * no transfer or gateway charge, so they read as "Free" rather than the default
 * "Bank Transfer".
 */
export function getPaymentMethodLabel(payment: {
  method: 'MANUAL' | 'PAYMENT_GATEWAY'
  amount: number
  gatewayProvider?: string | null
}): string {
  if (payment.amount <= 0) return 'Free'
  if (payment.method === 'PAYMENT_GATEWAY') {
    return `Online${payment.gatewayProvider ? ` (${payment.gatewayProvider})` : ''}`
  }
  return 'Bank Transfer'
}

export function getRefundStatusColor(status: string) {
  switch (status) {
    case 'COMPLETED':
      return 'bg-green-100 text-green-800 border-green-200'
    case 'FAILED':
      return 'bg-red-100 text-red-800 border-red-200'
    case 'PENDING':
      return 'bg-amber-100 text-amber-800 border-amber-200'
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}
