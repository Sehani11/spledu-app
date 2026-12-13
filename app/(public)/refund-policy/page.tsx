import type { Metadata } from 'next'

import { PageHeader } from '@/components/shared/PageHeader'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Refund Policy',
  description:
    'Read the Refund Policy for SPL Education & Training, including eligibility, cancellation terms, and refund procedures.',
  alternates: {
    canonical: `${siteUrl}/refund-policy`,
  },
  openGraph: {
    title: 'Refund Policy',
    description: 'Refund Policy for SPL Education & Training online learning platform.',
    type: 'website',
  },
}

const RefundPolicyPage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Refund Policy',
    description: 'Refund Policy for SPL Education & Training online learning platform.',
    url: `${siteUrl}/refund-policy`,
    publisher: {
      '@type': 'EducationalOrganization',
      name: 'SPL Education & Training',
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <div className="mx-auto max-w-4xl px-4 py-8 lg:py-12">
        <PageHeader
          title="Refund Policy"
          description="Please review our refund terms before purchasing any services."
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Refund Policy' }]}
        />

        <div className="prose prose-sm dark:prose-invert mt-8 max-w-none sm:prose-base">
          <h2>1. Introduction</h2>
          <p>
            SPL Education & Training is committed to providing high-quality education and training
            services. We understand that circumstances can change and that learners or clients may
            occasionally need to cancel or reschedule. This Refund Policy sets out the terms under
            which refunds are available for our services.
          </p>
          <p>
            This policy applies to all individual learners, parents and guardians of child learners,
            and corporate clients purchasing training services from SPL Education & Training.
          </p>
          <p>
            By booking or purchasing any of our services, you agree to the terms of this policy.
          </p>
          <h2>2. Services Covered</h2>
          <p>This policy covers all services offered by SPL Education & Training, including:</p>
          <ul>
            <li>IELTS, ESOL, and PTE examination preparation (individual and group sessions)</li>
            <li>Life in the UK test preparation</li>
            <li>Driving Theory test preparation</li>
            <li>English language tuition for school-age children</li>
            <li>Corporate and in-house training solutions</li>
            <li>Online course packages and lesson bundles</li>
          </ul>
          <h2>3. Your Legal Rights</h2>
          <p>
            As a consumer purchasing services online, you are protected under the{' '}
            <strong>
              Consumer Contracts (Information, Cancellation and Additional Charges) Regulations 2013
            </strong>
            . Under these regulations, you have the right to cancel a service contract within{' '}
            <strong>14 calendar days</strong> of purchase (the "cooling-off period") without giving
            any reason, provided the service has not yet begun.
          </p>
          <p>
            If you have requested that the service begins within the 14-day cooling-off period (for
            example, a lesson scheduled shortly after booking), you acknowledge that your right to a
            full refund may be reduced proportionally to reflect the service already delivered.
          </p>
          <p>
            These statutory rights are in addition to, and do not affect, the discretionary refund
            terms set out below.
          </p>
          <h2>4. Refund Terms — Individual Learners</h2>
          <h3>4.1 Single Sessions</h3>
          <p>For individually booked lessons or sessions:</p>
          <ul>
            <li>
              Cancellations made <strong>24 hours or more</strong> before the scheduled session:
              full refund or credit to your account for a future session, at your preference.
            </li>
            <li>
              Cancellations made <strong>less than 24 hours</strong> before the session: no refund
              will be issued. A credit note may be offered at the discretion of SPL Education &
              Training, particularly in cases of genuine emergency.
            </li>
            <li>
              Failure to attend a session without prior notice (no-show): no refund or credit will
              be issued.
            </li>
          </ul>
          <h3>4.2 Lesson Bundles and Course Packages</h3>
          <p>For pre-purchased lesson bundles or structured course packages:</p>
          <ul>
            <li>
              Cancellation before any sessions have been taken and within 14 days of purchase: full
              refund in accordance with your statutory cooling-off rights.
            </li>
            <li>
              Cancellation after sessions have begun: a pro-rata refund will be calculated based on
              the number of sessions remaining unused at the time of cancellation, less any
              applicable administration fee (see Section 7).
            </li>
            <li>No refund will be issued once all sessions in a package have been completed.</li>
            <li>
              Lesson bundles are valid for 12 months from the date of purchase. Unused sessions
              after this period will not be refunded.
            </li>
          </ul>
          <h3>4.3 School-Age Children</h3>
          <p>
            Where lessons are booked on behalf of a child learner, the parent or guardian is
            responsible for managing cancellations and refund requests. The same terms above apply.
            We ask parents to provide as much notice as possible so that tutor time can be
            reallocated.
          </p>
          <h2>5. Refund Terms — Corporate Clients</h2>
          <p>
            Corporate training packages are subject to the terms agreed in the relevant service
            agreement or purchase order. In the absence of a specific agreement, the following
            default terms apply:
          </p>
          <ul>
            <li>
              Cancellation <strong>14 or more days</strong> before the scheduled training start
              date: full refund less a 10% administration fee.
            </li>
            <li>
              Cancellation <strong>7 to 13 days</strong> before the start date: 50% refund, or the
              option to reschedule to an agreed alternative date at no additional charge.
            </li>
            <li>
              Cancellation <strong>less than 7 days</strong> before the start date: no refund.
              Rescheduling may be offered at the discretion of SPL Education & Training.
            </li>
            <li>
              Where a training course is partially delivered, a pro-rata refund will be
              calculated for undelivered sessions.
            </li>
            <li>Cancellations must be submitted in writing to {process.env.NEXT_PUBLIC_CONTACT_EMAIL}.</li>
          </ul>
          <h2>6. Cancellations or Changes by SPL Education & Training</h2>
          <p>
            In the rare event that SPL Education & Training needs to cancel or significantly
            reschedule a session or course, we will:
          </p>
          <ul>
            <li>Provide as much advance notice as possible</li>
            <li>Offer a full alternative session or rescheduled date at no additional cost</li>
            <li>
              Where a suitable alternative cannot be arranged, issue a full refund for the affected
              session(s)
            </li>
          </ul>
          <p>
            SPL Education & Training will not be liable for any additional costs or losses incurred
            by the learner or client as a result of a cancellation made by us, except as required by
            law.
          </p>
          <h2>7. Administration Fee</h2>
          <p>
            An administration fee of up to 10% of the total purchase price (or a minimum of £10,
            whichever is greater) may be deducted from refunds in the following circumstances:
          </p>
          <ul>
            <li>
              Cancellation of a lesson bundle or course package after the cooling-off period has
              expired
            </li>
            <li>Corporate training cancellations as outlined in Section 5</li>
            <li>Where third-party booking or payment processing costs have been incurred</li>
          </ul>
          <p>
            The administration fee will not be applied where the cancellation is due to a fault or
            failure on the part of SPL Education & Training.
          </p>
          <h2>8. How to Request a Refund</h2>
          <p>To request a refund, please contact us using the details below:</p>
          <ul>
            <li>Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</li>
            <li>Post: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</li>
          </ul>
          <p>
            Your request should include your full name, the service or session you are requesting a
            refund for, the date of purchase, and the reason for your cancellation. Supporting
            documentation may be requested in cases involving illness or emergency.
          </p>
          <p>
            We aim to process all refund requests within <strong>10 working days</strong> of
            receipt. Approved refunds will be returned to the original payment method used at the
            time of purchase.
          </p>
          <h2>9. Non-Refundable Items</h2>
          <p>The following are non-refundable in all circumstances:</p>
          <ul>
            <li>Administration and booking fees</li>
            <li>Any sessions or lessons already delivered</li>
            <li>Completed course packages</li>
            <li>No-show sessions where no advance notice was given</li>
            <li>
              Digital learning materials or resources that have already been accessed or downloaded
            </li>
          </ul>
          <h2>10. Exceptional Circumstances</h2>
          <p>
            We recognise that unforeseen and serious circumstances can arise — such as serious
            illness, bereavement, or other significant life events. In such cases, we will consider
            refund or credit requests outside of the standard terms on a case-by-case basis.
          </p>
          <p>
            To request consideration under exceptional circumstances, please contact us at {process.env.NEXT_PUBLIC_CONTACT_EMAIL}
            with a brief explanation and, where possible, supporting documentation. 
            All such requests will be treated with sensitivity and discretion.
          </p>
          <h2>11. Refund Summary</h2>
          <p>The table below provides a quick reference guide to our refund terms:</p>
          <div className="overflow-x-auto">
            <table className="w-full border border-border text-sm">
              <thead>
                <tr>
                  <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                    Service Type
                  </th>
                  <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                    Cancellation Window
                  </th>
                  <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                    Refund Entitlement
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border px-3 py-2">Individual lesson (single session)</td>
                  <td className="border px-3 py-2">24+ hours before session</td>
                  <td className="border px-3 py-2">Full refund or credit</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Individual lesson (single session)</td>
                  <td className="border px-3 py-2">Less than 24 hours before</td>
                  <td className="border px-3 py-2">No refund; credit at discretion</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Course / lesson bundle (not started)</td>
                  <td className="border px-3 py-2">Within 14 days of purchase</td>
                  <td className="border px-3 py-2">Full refund (consumer right)</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Course / lesson bundle (partially used)</td>
                  <td className="border px-3 py-2">Any time</td>
                  <td className="border px-3 py-2">Pro-rata refund for unused sessions</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Course / lesson bundle (fully completed)</td>
                  <td className="border px-3 py-2">N/A</td>
                  <td className="border px-3 py-2">No refund</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Corporate training package</td>
                  <td className="border px-3 py-2">14+ days before start date</td>
                  <td className="border px-3 py-2">Full refund less admin fee</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Corporate training package</td>
                  <td className="border px-3 py-2">Less than 14 days before start</td>
                  <td className="border px-3 py-2">50% refund or rescheduling</td>
                </tr>
                <tr>
                  <td className="border px-3 py-2">Corporate training (in progress)</td>
                  <td className="border px-3 py-2">Any time</td>
                  <td className="border px-3 py-2">Pro-rata for undelivered sessions</td>
                </tr>
              </tbody>
            </table>
          </div>
          <h2>12. Disputes</h2>
          <p>
            If you are dissatisfied with the outcome of a refund request, you may raise a formal
            complaint in accordance with our Complaints Policy, which is available on our website.
          </p>
          <p>If a dispute cannot be resolved internally, you may seek assistance from:</p>
          <ul>
            <li>Citizens Advice Consumer Service: www.citizensadvice.org.uk / 0808 223 1133</li>
            <li>
              Your bank or card provider, who may be able to assist with a chargeback in certain
              circumstances
            </li>
          </ul>
          <h2>13. Changes to This Policy</h2>
          <p>
            SPL Education & Training reserves the right to update this Refund Policy at any time.
            Changes will be posted on our website with a revised date. The policy in effect at the
            time of your purchase will apply to that transaction.
          </p>
          <p>
            <strong>Last Updated:</strong> Last updated: March 2026
          </p>
          <p>
            <strong>Next Review Date:</strong> March 2027
          </p>
          <p>
            <strong>Policy Owner:</strong> SPL Education & Training
          </p>
        </div>
      </div>
    </>
  )
}

export default RefundPolicyPage
