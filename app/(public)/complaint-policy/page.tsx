import type { Metadata } from 'next'

import { PageHeader } from '@/components/shared/PageHeader'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Complaint Policy',
  description:
    'Learn about our complaint policy and how we handle feedback, concerns, and disputes at SPL Education & Training.',
  alternates: {
    canonical: `${siteUrl}/complaint-policy`,
  },
  openGraph: {
    title: 'Complaint Policy',
    description: 'Complaint Policy for SPL Education & Training online learning platform.',
    type: 'website',
  },
}

const ComplaintPolicyPage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Complaint Policy',
    description: 'Complaint Policy for SPL Education & Training online learning platform.',
    url: `${siteUrl}/complaint-policy`,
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
          title="Complaint Policy"
          description="How we handle complaints and ensure your satisfaction with our services."
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Complaint Policy' }]}
        />

        <div className="prose prose-sm dark:prose-invert mt-8 max-w-none sm:prose-base">
          <h2>1. Purpose</h2>
          <p>
            SPL Education & Training is committed to providing high-quality education and training
            services to all our learners, clients, and stakeholders. We value feedback and take all
            complaints seriously. This policy sets out how we receive, handle, and resolve
            complaints in a fair, transparent, and timely manner.
          </p>
          <p>
            We view complaints as an opportunity to improve our services and strengthen trust with
            those we work with.
          </p>

          <h2>2. Scope</h2>
          <p>This policy applies to complaints received from:</p>
          <ul>
            <li>Individual learners (adults and school-age students)</li>
            <li>Parents and guardians of child learners</li>
            <li>Corporate clients and their employees</li>
            <li>Members of the public</li>
          </ul>
          <p>
            It covers complaints about any aspect of our services, including teaching quality,
            administrative processes, communication, online platform experience, and staff conduct.
          </p>

          <h2>3. What Is a Complaint?</h2>
          <p>
            A complaint is any expression of dissatisfaction about our services, staff, or processes
            that requires a formal response. This is distinct from:
          </p>
          <ul>
            <li>General feedback or suggestions, which we also welcome and handle separately</li>
            <li>
              Safeguarding concerns, which are handled exclusively under our Safeguarding Policy
            </li>
            <li>
              Data protection concerns, which are handled under our Privacy Policy and escalated to
              the ICO if required
            </li>
          </ul>

          <h2>4. Our Commitments</h2>
          <p>When handling complaints, we commit to:</p>
          <ul>
            <li>Treating all complainants with respect, fairness, and without prejudice</li>
            <li>Acknowledging complaints promptly</li>
            <li>Investigating complaints thoroughly and impartially</li>
            <li>Keeping complainants informed throughout the process</li>
            <li>Responding within the timeframes set out in this policy</li>
            <li>
              Keeping all complaint details confidential, sharing information only where necessary
            </li>
            <li>Learning from complaints to improve our services</li>
          </ul>

          <h2>5. How to Make a Complaint</h2>
          <p>Complaints can be submitted in the following ways:</p>
          <ul>
            <li>By email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</li>
            <li>By post: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</li>
            <li>Via the complaints form on our website (where available)</li>
          </ul>
          <p>
            When submitting a complaint, please include your full name and contact details, a clear
            description of the issue and when it occurred, any relevant supporting information or
            evidence, and what outcome you are seeking.
          </p>
          <p>Complaints on behalf of child learners should be submitted by a parent or guardian.</p>

          <h2>6. Complaints Process Overview</h2>
          <table className="w-full border border-border text-sm">
            <thead>
              <tr>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Stage</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                  Who Handles It
                </th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Timeframe</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Outcome</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-3 py-2">Stage 1 – Informal</td>
                <td className="border px-3 py-2">Any staff member or tutor</td>
                <td className="border px-3 py-2">Within 5 working days</td>
                <td className="border px-3 py-2">Resolution or escalation</td>
              </tr>
              <tr>
                <td>Stage 2 – Formal</td>
                <td>Business Owner / Manager</td>
                <td>Within 10 working days</td>
                <td>Written response issued</td>
              </tr>
              <tr>
                <td>Stage 3 – Final Review</td>
                <td>Senior Management / Owner</td>
                <td>Within 15 working days</td>
                <td>Final written decision</td>
              </tr>
              <tr>
                <td>External</td>
                <td>Relevant external body</td>
                <td>Per external body timelines</td>
                <td>Independent decision</td>
              </tr>
            </tbody>
          </table>

          <h2>7. Stage 1 – Informal Resolution</h2>
          <p>
            We encourage complainants to first raise concerns informally, as many issues can be
            resolved quickly and without the need for a formal process.
          </p>
          <p>
            Upon receiving an informal complaint, the relevant staff member or tutor will
            acknowledge the concern promptly (normally within 2 working days) and attempt to resolve
            the issue directly. Any agreed resolution will be confirmed in writing where
            appropriate.
          </p>
          <p>
            If the matter cannot be resolved informally within 5 working days, or if the complainant
            is not satisfied, the complaint will be escalated to Stage 2.
          </p>

          <h2>8. Stage 2 – Formal Complaint</h2>
          <p>
            If the issue remains unresolved, the complainant may submit a formal written complaint.
            Upon receipt, we will:
          </p>
          <ul>
            <li>Send a written acknowledgement within 3 working days</li>
            <li>Assign the complaint to the Business Owner or a senior member of staff</li>
            <li>
              Conduct a thorough investigation, which may include reviewing records and speaking to
              relevant staff
            </li>
            <li>Issue a full written response within 10 working days of acknowledgement</li>
          </ul>
          <p>
            The written response will include a summary of the investigation, findings, any actions
            to be taken, and information about how to escalate further if the complainant remains
            dissatisfied.
          </p>

          <h2>9. Stage 3 – Final Internal Review</h2>
          <p>
            If the complainant remains dissatisfied after Stage 2, they may request a final internal
            review in writing within 10 working days of receiving the Stage 2 response.
          </p>
          <p>
            The final review will be conducted by the most senior available person not previously
            involved in the complaint. A final written decision will be issued within 15 working
            days. This decision represents the conclusion of our internal complaints process.
          </p>

          <h2>10. External Escalation</h2>
          <p>
            <strong>Data Protection Complaints — Information Commissioner's Office (ICO)</strong>
          </p>
          <ul>
            <li>Website: www.ico.org.uk</li>
            <li>Helpline: 0303 123 1113</li>
          </ul>
          <p>
            <strong>Consumer Complaints — Citizens Advice Consumer Service</strong>
          </p>
          <ul>
            <li>Website: www.citizensadvice.org.uk</li>
            <li>Phone: 0808 223 1133</li>
          </ul>
          <p>
            <strong>Safeguarding Concerns</strong>
          </p>
          <p>
            Safeguarding concerns should be reported directly to local authority children's or adult
            social care services, or the NSPCC. Please refer to our Safeguarding Policy for further
            guidance.
          </p>

          <h2>11. Anonymous Complaints</h2>
          <p>
            We will consider anonymous complaints where sufficient information is provided to enable
            an investigation. However, we may be limited in our ability to fully investigate or
            provide feedback where the complainant cannot be identified.
          </p>

          <h2>12. Unreasonable or Persistent Complaints</h2>
          <p>
            We are committed to treating all complainants fairly. However, we reserve the right to
            take appropriate action where complaints are found to be vexatious, repetitive, or
            abusive/threatening towards our staff. In such cases, we may decline to continue
            correspondence and will notify the complainant in writing.
          </p>

          <h2>13. Record Keeping</h2>
          <p>
            All complaints and their outcomes will be recorded and stored securely in accordance
            with our Privacy Policy and UK GDPR. Records will be retained for a minimum of 3 years
            and used to identify trends and improve our services.
          </p>

          <h2>14. Policy Review</h2>
          <p>
            This policy will be reviewed annually or following any significant complaint or change
            in legislation.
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

export default ComplaintPolicyPage
