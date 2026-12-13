import type { Metadata } from 'next'

import { PoliciesClient } from '@/components/policies/PoliciesClient'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Legal & Policies',
  description:
    'Read the legal policies for SPL Education & Training, including Terms & Conditions, Privacy Policy, Refund Policy, Complaint Policy, Safeguarding Policy, and Cookie Policy.',
  alternates: {
    canonical: `${siteUrl}/policies`,
  },
  openGraph: {
    title: 'Legal & Policies',
    description: 'Legal policies for SPL Education & Training online learning platform.',
    type: 'website',
  },
}

export default function PoliciesPage() {
  return <PoliciesClient />
}
