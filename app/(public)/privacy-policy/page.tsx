import type { Metadata } from 'next'

import { PageHeader } from '@/components/shared/PageHeader'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Read the Privacy Policy for SPL Education & Training, including how we collect, use, and protect your personal data.',
  alternates: {
    canonical: `${siteUrl}/privacy`,
  },
  openGraph: {
    title: 'Privacy Policy',
    description: 'Privacy Policy for SPL Education & Training online learning platform.',
    type: 'website',
  },
}

const PrivacyPage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Privacy Policy',
    description: 'Privacy Policy for SPL Education & Training online learning platform.',
    url: `${siteUrl}/privacy`,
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
          title="Privacy Policy"
          description="Learn how we collect, use, and protect your personal data."
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Privacy Policy' }]}
        />

        <div className="prose prose-sm dark:prose-invert mt-8 max-w-none sm:prose-base">
          <h2>1. Introduction</h2>
          <p>
            SPL Education & Training (“we”, “us”, “our”) is committed to protecting and respecting
            your privacy. This Privacy Policy explains how we collect, use, store, and protect your
            personal data when you visit our website or use our services.
          </p>
          <p>
            It applies to all users including students, parents/guardians, corporate clients, and
            website visitors. We comply with the UK General Data Protection Regulation (UK GDPR) and
            the Data Protection Act 2018.
          </p>

          <h2>2. Who We Are</h2>
          <p>SPL Education & Training is the data controller responsible for your personal data.</p>
          <ul>
            <li>Business Name: SPL Education & Training</li>
            <li>Address: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</li>
            <li>Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</li>
          </ul>

          <h2>3. What Data We Collect</h2>

          <h3>3.1 Data you provide directly</h3>
          <ul>
            <li>Full name</li>
            <li>Email address</li>
            <li>Phone number</li>
            <li>Date of birth (where required)</li>
            <li>Educational background and level</li>
            <li>Payment information (processed via third-party providers)</li>
            <li>Communications and correspondence</li>
          </ul>

          <h3>3.2 Data collected automatically</h3>
          <ul>
            <li>IP address</li>
            <li>Browser type and version</li>
            <li>Pages visited and time spent</li>
            <li>Referring website addresses</li>
            <li>Cookie data</li>
          </ul>

          <h3>3.3 Data about children</h3>
          <p>
            Where students are under 18, data is collected from parents or guardians. We do not
            knowingly collect data from children under 13 without verified parental consent.
          </p>

          <h2>4. How We Use Your Data</h2>
          <ul>
            <li>Provide and manage education services</li>
            <li>Process enrolments, bookings, and payments</li>
            <li>Communicate regarding courses and enquiries</li>
            <li>Send schedules, updates, and reminders</li>
            <li>Personalise learning experience</li>
            <li>Comply with legal obligations</li>
            <li>Improve our services</li>
            <li>Respond to feedback or complaints</li>
            <li>Support corporate training agreements</li>
          </ul>

          <h2>5. Legal Basis for Processing</h2>
          <ul>
            <li>Contract</li>
            <li>Legitimate Interests</li>
            <li>Legal Obligation</li>
            <li>Consent</li>
          </ul>

          <h2>6. Data Sharing</h2>
          <p>We do not sell your personal data. We may share data with:</p>
          <ul>
            <li>Third-party service providers (payments, video platforms, email services)</li>
            <li>Corporate clients (for employer-arranged training)</li>
            <li>Regulatory or law enforcement authorities</li>
          </ul>

          <h2>7. International Transfers</h2>
          <p>
            Where data is transferred outside the UK, we ensure appropriate safeguards such as
            Standard Contractual Clauses or adequacy decisions.
          </p>

          <h2>8. Data Retention</h2>
          <ul>
            <li>Student records: up to 7 years</li>
            <li>Financial records: 7 years</li>
            <li>Marketing data: until consent is withdrawn</li>
            <li>Analytics data: up to 26 months</li>
          </ul>

          <h2>9. Your Rights</h2>
          <ul>
            <li>Right of Access</li>
            <li>Right to Rectification</li>
            <li>Right to Erasure</li>
            <li>Right to Restrict Processing</li>
            <li>Right to Data Portability</li>
            <li>Right to Object</li>
            <li>Right to Withdraw Consent</li>
          </ul>
          <p>
            To exercise your rights, contact us at {process.env.NEXT_PUBLIC_CONTACT_EMAIL}. We will respond within
            one calendar month.
          </p>

          <h2>10. Security</h2>
          <p>
            We implement appropriate technical and organisational measures to protect your data,
            including secure servers, encryption, and restricted access.
          </p>
          <p>In case of a data breach, we will notify the ICO within 72 hours where required.</p>

          <h2>11. Children's Privacy</h2>
          <p>
            For users under 18, parental or guardian consent is required. We do not use children's
            data for marketing purposes.
          </p>

          <h2>12. Links to Other Websites</h2>
          <p>
            Our website may contain links to third-party websites. We are not responsible for their
            privacy practices.
          </p>

          <h2>13. Changes to This Policy</h2>
          <p>
            We may update this policy periodically. Changes will be posted on this page with an
            updated date.
          </p>

          <h2>14. Complaints</h2>
          <p>You may lodge a complaint with the Information Commissioner's Office (ICO):</p>
          <ul>
            <li>Website: www.ico.org.uk</li>
            <li>Helpline: 0303 123 1113</li>
          </ul>
          <p>We encourage you to contact us first to resolve any concerns.</p>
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

export default PrivacyPage
