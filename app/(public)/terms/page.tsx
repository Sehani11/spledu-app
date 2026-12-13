import type { Metadata } from 'next'

import { PageHeader } from '@/components/shared/PageHeader'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description:
    'Read the Terms & Conditions for using SPL Education & Training platform, including account terms, payment policies, and session guidelines.',
  alternates: {
    canonical: `${siteUrl}/terms`,
  },
  openGraph: {
    title: 'Terms & Conditions',
    description:
      'Terms & Conditions for SPL Education & Training online learning platform.',
    type: 'website',
  },
}

const TermsPage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Terms & Conditions',
    description:
      'Terms & Conditions for SPL Education & Training online learning platform.',
    url: `${siteUrl}/terms`,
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
          title="Terms & Conditions"
          description="Please read these terms carefully before using our platform."
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'Terms & Conditions' },
          ]}
        />

        <div className="prose prose-sm dark:prose-invert mt-8 max-w-none sm:prose-base">
          <h2>1. Introduction</h2>
          <p>
            Welcome to SPL Education & Training. These Terms and Conditions govern your use of our
            online English education platform and services. By accessing or using our platform, you
            agree to be bound by these terms. If you do not agree, please do not use our services.
          </p>
          <p>
            SPL Education & Training is an online platform providing accredited English language
            education, including IELTS preparation, business English, and general English courses.
          </p>

          <h2>2. Account Terms</h2>
          <p>To use our services, you must:</p>
          <ul>
            <li>Provide accurate and complete registration information</li>
            <li>Maintain the security of your account credentials</li>
            <li>Notify us immediately of any unauthorised use of your account</li>
            <li>Accept responsibility for all activities under your account</li>
          </ul>
          <p>
            We reserve the right to suspend or terminate accounts that violate these terms or engage
            in prohibited activities.
          </p>

          <h2>3. Payment Terms</h2>
          <p>
            Payment for our courses and services is processed via manual bank transfer. Upon
            enrolment, you will receive bank transfer details and instructions.
          </p>
          <ul>
            <li>
              Payments must be submitted along with proof of transfer (receipt or screenshot) via
              your account dashboard
            </li>
            <li>
              Payment verification is conducted manually by our team and may take up to 48 hours
            </li>
            <li>
              Access to paid services is granted only after payment has been verified and approved
            </li>
            <li>
              Refund requests must be submitted within 14 days of payment and are subject to review
            </li>
          </ul>

          <h2>4. Session Policies</h2>
          <h3>Booking</h3>
          <p>
            Sessions are booked through the platform. Availability depends on tutor schedules and
            your selected course. Session requests are subject to approval by your assigned tutor
            or administrator.
          </p>
          <h3>Cancellation and Rescheduling</h3>
          <ul>
            <li>
              Cancellations must be made at least 24 hours before the scheduled session time
            </li>
            <li>
              Late cancellations or no-shows may result in the session being marked as completed
            </li>
            <li>
              Rescheduling requests should be submitted through the platform as early as possible
            </li>
          </ul>
          <h3>Live Sessions</h3>
          <p>
            Live sessions are conducted via third-party video conferencing tools. You are responsible
            for ensuring a stable internet connection and a suitable learning environment.
          </p>

          <h2>5. Intellectual Property</h2>
          <p>
            All course materials, content, assessments, and resources provided through SPL
            Education are the intellectual property of SPL Education & Training or its licensors.
          </p>
          <ul>
            <li>Materials are provided for personal, educational use only</li>
            <li>
              You may not reproduce, distribute, or share course materials without written permission
            </li>
            <li>
              Unauthorised use of our intellectual property may result in account termination and
              legal action
            </li>
          </ul>

          <h2>6. Privacy</h2>
          <p>
            Your privacy is important to us. We collect and process personal data in accordance with
            applicable data protection laws, including the UK General Data Protection Regulation (UK
            GDPR). For full details on how we handle your data, please refer to our Privacy Policy.
          </p>

          <h2>7. Limitation of Liability</h2>
          <p>
            SPL Education & Training provides its services on an &ldquo;as is&rdquo; basis. While we
            strive to deliver high-quality education:
          </p>
          <ul>
            <li>
              We do not guarantee specific learning outcomes or examination results
            </li>
            <li>
              We are not liable for interruptions caused by technical issues beyond our control
            </li>
            <li>
              Our total liability shall not exceed the amount paid by you for the services in
              question
            </li>
            <li>
              We are not responsible for content or services provided by third-party platforms used
              during sessions
            </li>
          </ul>

          <h2>8. Governing Law</h2>
          <p>
            These Terms and Conditions are governed by and construed in accordance with the laws of
            England and Wales. Any disputes arising from these terms shall be subject to the
            exclusive jurisdiction of the courts of England and Wales.
          </p>

          <h2>9. Contact Information</h2>
          <p>
            If you have any questions about these Terms and Conditions, please contact us through
            our contact page or email us at {process.env.NEXT_PUBLIC_CONTACT_EMAIL}.
          </p>

          <p className="text-muted-foreground mt-8 text-xs">
            Last updated: March 2026
          </p>
        </div>
      </div>
    </>
  )
}

export default TermsPage
