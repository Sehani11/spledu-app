'use client'

import { useEffect, useRef, useState } from 'react'

import { PageHeader } from '@/components/shared/PageHeader'

import { cn } from '@/lib/utils'
import { DSL_NAME } from '@/lib/constants/common'

const POLICIES = [
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'refund', label: 'Refund Policy' },
  { id: 'complaint', label: 'Complaint Policy' },
  { id: 'safeguarding', label: 'Safeguarding Policy' },
  { id: 'cookies', label: 'Cookie Policy' },
] as const

function scrollToSection(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const offset = 88 // sticky header height
  const top = el.getBoundingClientRect().top + window.scrollY - offset
  window.scrollTo({ top, behavior: 'smooth' })
}

export function PoliciesClient() {
  const [activeId, setActiveId] = useState<string>(POLICIES[0].id)
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    const elements = POLICIES.map(({ id }) => document.getElementById(id)).filter(
      Boolean,
    ) as HTMLElement[]

    observerRef.current = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible.length > 0) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 },
    )

    elements.forEach((el) => observerRef.current?.observe(el))
    return () => observerRef.current?.disconnect()
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:py-12">
      <PageHeader
        title="Legal & Policies"
        description="Our policies covering your rights, privacy, and how we operate."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Legal & Policies' }]}
      />

      {/* Mobile policy selector */}
      <div className="mt-6 md:hidden">
        <select
          className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          value={activeId}
          onChange={(e) => {
            setActiveId(e.target.value)
            scrollToSection(e.target.value)
          }}
        >
          {POLICIES.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-8 flex gap-10">
        {/* Sticky sidebar — desktop only */}
        <aside className="hidden md:block w-52 shrink-0">
          <nav className="sticky top-24 flex flex-col gap-1">
            <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Policies
            </p>
            {POLICIES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
                className={cn(
                  'rounded-lg px-3 py-2 text-left text-sm transition-colors',
                  activeId === id
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'text-foreground/70 hover:bg-muted hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Policy content */}
        <div className="min-w-0 flex-1 space-y-16">
          {/* ── Terms & Conditions ───────────────────────────────────────── */}
          <section id="terms" className="scroll-mt-24">
            <h2 className="mb-6 text-xl font-bold tracking-tight">Terms &amp; Conditions</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <h4>1. Introduction</h4>
              <p>
                Welcome to SPL Education &amp; Training. These Terms and Conditions govern your use
                of our online English education platform and services. By accessing or using our
                platform, you agree to be bound by these terms. If you do not agree, please do not
                use our services.
              </p>
              <p>
                SPL Education &amp; Training is an online platform providing accredited English
                language education, including IELTS preparation, business English, and general
                English programmes.
              </p>

              <h4>2. Account Terms</h4>
              <p>To use our services, you must:</p>
              <ul>
                <li>Provide accurate and complete registration information</li>
                <li>Maintain the security of your account credentials</li>
                <li>Notify us immediately of any unauthorised use of your account</li>
                <li>Accept responsibility for all activities under your account</li>
              </ul>
              <p>
                We reserve the right to suspend or terminate accounts that violate these terms or
                engage in prohibited activities.
              </p>

              <h4>3. Payment Terms</h4>
              <p>
                Payment for our programmes and services is processed via manual bank transfer. Upon
                enrolment, you will receive bank transfer details and instructions.
              </p>
              <ul>
                <li>
                  Payments must be submitted along with proof of transfer (receipt or screenshot)
                  via your account dashboard
                </li>
                <li>
                  Payment verification is conducted manually by our team and may take up to 48 hours
                </li>
                <li>
                  Access to paid services is granted only after payment has been verified and
                  approved
                </li>
                <li>
                  Refund requests must be submitted within 14 days of payment and are subject to
                  review
                </li>
              </ul>

              <h4>4. Session Policies</h4>
              <h4>Booking</h4>
              <p>
                Sessions are booked through the platform. Availability depends on tutor schedules
                and your selected programme. Session requests are subject to approval by your
                assigned tutor or administrator.
              </p>
              <h4>Cancellation and Rescheduling</h4>
              <ul>
                <li>
                  Cancellations must be made at least 24 hours before the scheduled session time
                </li>
                <li>
                  Late cancellations or no-shows may result in the session being marked as completed
                </li>
                <li>
                  Rescheduling requests should be submitted through the platform as early as
                  possible
                </li>
              </ul>
              <h4>Live Sessions</h4>
              <p>
                Live sessions are conducted via third-party video conferencing tools. You are
                responsible for ensuring a stable internet connection and a suitable learning
                environment.
              </p>

              <h4>5. Intellectual Property</h4>
              <p>
                All course materials, content, assessments, and resources provided through SPL
                Education are the intellectual property of SPL Education &amp; Training or its
                licensors.
              </p>
              <ul>
                <li>Materials are provided for personal, educational use only</li>
                <li>
                  You may not reproduce, distribute, or share course materials without written
                  permission
                </li>
                <li>
                  Unauthorised use of our intellectual property may result in account termination
                  and legal action
                </li>
              </ul>

              <h4>6. Privacy</h4>
              <p>
                Your privacy is important to us. We collect and process personal data in accordance
                with applicable data protection laws, including the UK General Data Protection
                Regulation (UK GDPR). For full details on how we handle your data, please refer to
                our Privacy Policy below.
              </p>

              <h4>7. Limitation of Liability</h4>
              <p>
                SPL Education &amp; Training provides its services on an &ldquo;as is&rdquo; basis.
                While we strive to deliver high-quality education:
              </p>
              <ul>
                <li>We do not guarantee specific learning outcomes or examination results</li>
                <li>
                  We are not liable for interruptions caused by technical issues beyond our control
                </li>
                <li>
                  Our total liability shall not exceed the amount paid by you for the services in
                  question
                </li>
                <li>
                  We are not responsible for content or services provided by third-party platforms
                  used during sessions
                </li>
              </ul>

              <h4>8. Governing Law</h4>
              <p>
                These Terms and Conditions are governed by and construed in accordance with the laws
                of England and Wales. Any disputes arising from these terms shall be subject to the
                exclusive jurisdiction of the courts of England and Wales.
              </p>

              <h4>9. Contact Information</h4>
              <p>
                If you have any questions about these Terms and Conditions, please contact us
                through our contact page or email us at {process.env.NEXT_PUBLIC_CONTACT_EMAIL}.
              </p>
              <p className="text-muted-foreground text-xs">Last updated: March 2026</p>
            </div>
          </section>

          <hr className="border-border" />

          {/* ── Privacy Policy ───────────────────────────────────────────── */}
          <section id="privacy" className="scroll-mt-24">
            <h2 className="mb-6 text-xl font-bold tracking-tight">Privacy Policy</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <h4>1. Introduction</h4>
              <p>
                SPL Education &amp; Training (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;)
                is committed to protecting and respecting your privacy. This Privacy Policy explains
                how we collect, use, store, and protect your personal data when you visit our
                website or use our services.
              </p>
              <p>
                It applies to all users including students, parents/guardians, corporate clients,
                and website visitors. We comply with the UK General Data Protection Regulation (UK
                GDPR) and the Data Protection Act 2018.
              </p>

              <h4>2. Who We Are</h4>
              <p>
                SPL Education &amp; Training is the data controller responsible for your personal
                data.
              </p>
              <ul>
                <li>Business Name: SPL Education &amp; Training</li>
                <li>Address: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</li>
                <li>Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</li>
              </ul>

              <h4>3. What Data We Collect</h4>
              <h4>3.1 Data you provide directly</h4>
              <ul>
                <li>Full name</li>
                <li>Email address</li>
                <li>Phone number</li>
                <li>Date of birth (where required)</li>
                <li>Educational background and level</li>
                <li>Payment information (processed via third-party providers)</li>
                <li>Communications and correspondence</li>
              </ul>
              <h4>3.2 Data collected automatically</h4>
              <ul>
                <li>IP address</li>
                <li>Browser type and version</li>
                <li>Pages visited and time spent</li>
                <li>Referring website addresses</li>
                <li>Cookie data</li>
              </ul>
              <h4>3.3 Data about children</h4>
              <p>
                Where students are under 18, data is collected from parents or guardians. We do not
                knowingly collect data from children under 13 without verified parental consent.
              </p>

              <h4>4. How We Use Your Data</h4>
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

              <h4>5. Legal Basis for Processing</h4>
              <ul>
                <li>Contract</li>
                <li>Legitimate Interests</li>
                <li>Legal Obligation</li>
                <li>Consent</li>
              </ul>

              <h4>6. Data Sharing</h4>
              <p>We do not sell your personal data. We may share data with:</p>
              <ul>
                <li>Third-party service providers (payments, video platforms, email services)</li>
                <li>Corporate clients (for employer-arranged training)</li>
                <li>Regulatory or law enforcement authorities</li>
              </ul>

              <h4>7. International Transfers</h4>
              <p>
                Where data is transferred outside the UK, we ensure appropriate safeguards such as
                Standard Contractual Clauses or adequacy decisions.
              </p>

              <h4>8. Data Retention</h4>
              <ul>
                <li>Student records: up to 7 years</li>
                <li>Financial records: 7 years</li>
                <li>Marketing data: until consent is withdrawn</li>
                <li>Analytics data: up to 26 months</li>
              </ul>

              <h4>9. Your Rights</h4>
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
                To exercise your rights, contact us at {process.env.NEXT_PUBLIC_CONTACT_EMAIL}. We will respond
                within one calendar month.
              </p>

              <h4>10. Security</h4>
              <p>
                We implement appropriate technical and organisational measures to protect your data,
                including secure servers, encryption, and restricted access.
              </p>
              <p>
                In case of a data breach, we will notify the ICO within 72 hours where required.
              </p>

              <h4>11. Children&apos;s Privacy</h4>
              <p>
                For users under 18, parental or guardian consent is required. We do not use
                children&apos;s data for marketing purposes.
              </p>

              <h4>12. Links to Other Websites</h4>
              <p>
                Our website may contain links to third-party websites. We are not responsible for
                their privacy practices.
              </p>

              <h4>13. Changes to This Policy</h4>
              <p>
                We may update this policy periodically. Changes will be posted on this page with an
                updated date.
              </p>

              <h4>14. Complaints</h4>
              <p>
                You may lodge a complaint with the Information Commissioner&apos;s Office (ICO):
              </p>
              <ul>
                <li>Website: www.ico.org.uk</li>
                <li>Helpline: 0303 123 1113</li>
              </ul>
              <p>We encourage you to contact us first to resolve any concerns.</p>
              <p className="text-muted-foreground text-xs">
                Last updated: March 2026 &middot; Next review: March 2027
              </p>
            </div>
          </section>

          <hr className="border-border" />

          {/* ── Refund Policy ────────────────────────────────────────────── */}
          <section id="refund" className="scroll-mt-24">
            <h2 className="mb-6 text-xl font-bold tracking-tight">Refund Policy</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <h4>1. Introduction</h4>
              <p>
                SPL Education &amp; Training is committed to providing high-quality education and
                training services. We understand that circumstances can change and that learners or
                clients may occasionally need to cancel or reschedule. This Refund Policy sets out
                the terms under which refunds are available for our services.
              </p>
              <p>
                This policy applies to all individual learners, parents and guardians of child
                learners, and corporate clients purchasing training services from SPL Education
                &amp; Training.
              </p>
              <p>
                By booking or purchasing any of our services, you agree to the terms of this policy.
              </p>

              <h4>2. Services Covered</h4>
              <p>
                This policy covers all services offered by SPL Education &amp; Training, including:
              </p>
              <ul>
                <li>
                  IELTS, ESOL, and PTE examination preparation (individual and group sessions)
                </li>
                <li>Life in the UK test preparation</li>
                <li>Driving Theory test preparation</li>
                <li>English language tuition for school-age children</li>
                <li>Corporate and in-house training solutions</li>
                <li>Online course packages and lesson bundles</li>
              </ul>

              <h4>3. Your Legal Rights</h4>
              <p>
                As a consumer purchasing services online, you are protected under the{' '}
                <strong>
                  Consumer Contracts (Information, Cancellation and Additional Charges) Regulations
                  2013
                </strong>
                . Under these regulations, you have the right to cancel a service contract within{' '}
                <strong>14 calendar days</strong> of purchase (the &ldquo;cooling-off period&rdquo;)
                without giving any reason, provided the service has not yet begun.
              </p>
              <p>
                If you have requested that the service begins within the 14-day cooling-off period
                (for example, a lesson scheduled shortly after booking), you acknowledge that your
                right to a full refund may be reduced proportionally to reflect the service already
                delivered.
              </p>

              <h4>4. Refund Terms — Individual Learners</h4>
              <h4>4.1 Single Sessions</h4>
              <p>For individually booked lessons or sessions:</p>
              <ul>
                <li>
                  Cancellations made <strong>24 hours or more</strong> before the scheduled session:
                  full refund or credit to your account for a future session, at your preference.
                </li>
                <li>
                  Cancellations made <strong>less than 24 hours</strong> before the session: no
                  refund will be issued. A credit note may be offered at the discretion of SPL
                  Education &amp; Training, particularly in cases of genuine emergency.
                </li>
                <li>
                  Failure to attend a session without prior notice (no-show): no refund or credit
                  will be issued.
                </li>
              </ul>
              <h4>4.2 Lesson Bundles and Course Packages</h4>
              <ul>
                <li>
                  Cancellation before any sessions have been taken and within 14 days of purchase:
                  full refund in accordance with your statutory cooling-off rights.
                </li>
                <li>
                  Cancellation after sessions have begun: a pro-rata refund will be calculated based
                  on the number of sessions remaining unused at the time of cancellation, less any
                  applicable administration fee (see Section 7).
                </li>
                <li>
                  No refund will be issued once all sessions in a package have been completed.
                </li>
                <li>
                  Lesson bundles are valid for 12 months from the date of purchase. Unused sessions
                  after this period will not be refunded.
                </li>
              </ul>
              <h4>4.3 School-Age Children</h4>
              <p>
                Where lessons are booked on behalf of a child learner, the parent or guardian is
                responsible for managing cancellations and refund requests. The same terms above
                apply.
              </p>

              <h4>5. Refund Terms — Corporate Clients</h4>
              <ul>
                <li>
                  Cancellation <strong>14 or more days</strong> before the scheduled training start
                  date: full refund less a 10% administration fee.
                </li>
                <li>
                  Cancellation <strong>7 to 13 days</strong> before the start date: 50% refund, or
                  the option to reschedule to an agreed alternative date at no additional charge.
                </li>
                <li>
                  Cancellation <strong>less than 7 days</strong> before the start date: no refund.
                  Rescheduling may be offered at the discretion of SPL Education &amp; Training.
                </li>
                <li>
                  Where a training programme is partially delivered, a pro-rata refund will be
                  calculated for undelivered sessions.
                </li>
                <li>Cancellations must be submitted in writing to {process.env.NEXT_PUBLIC_CONTACT_EMAIL}.</li>
              </ul>

              <h4>6. Cancellations or Changes by SPL Education &amp; Training</h4>
              <p>
                In the rare event that SPL Education &amp; Training needs to cancel or significantly
                reschedule a session or course, we will:
              </p>
              <ul>
                <li>Provide as much advance notice as possible</li>
                <li>Offer a full alternative session or rescheduled date at no additional cost</li>
                <li>
                  Where a suitable alternative cannot be arranged, issue a full refund for the
                  affected session(s)
                </li>
              </ul>

              <h4>7. Administration Fee</h4>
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

              <h4>8. How to Request a Refund</h4>
              <p>To request a refund, please contact us:</p>
              <ul>
                <li>Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</li>
                <li>Post: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</li>
              </ul>
              <p>
                Your request should include your full name, the service or session you are
                requesting a refund for, the date of purchase, and the reason for your cancellation.
                We aim to process all refund requests within <strong>10 working days</strong> of
                receipt.
              </p>

              <h4>9. Non-Refundable Items</h4>
              <ul>
                <li>Administration and booking fees</li>
                <li>Any sessions or lessons already delivered</li>
                <li>Completed course packages</li>
                <li>No-show sessions where no advance notice was given</li>
                <li>
                  Digital learning materials or resources that have already been accessed or
                  downloaded
                </li>
              </ul>

              <h4>10. Exceptional Circumstances</h4>
              <p>
                We recognise that unforeseen and serious circumstances can arise — such as serious
                illness, bereavement, or other significant life events. In such cases, we will
                consider refund or credit requests outside of the standard terms on a case-by-case
                basis.
              </p>

              <h4>11. Refund Summary</h4>
              <div className="overflow-x-auto not-prose">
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

              <h4>12. Disputes</h4>
              <p>
                If you are dissatisfied with the outcome of a refund request, you may raise a formal
                complaint in accordance with our Complaints Policy below.
              </p>
              <ul>
                <li>Citizens Advice Consumer Service: www.citizensadvice.org.uk / 0808 223 1133</li>
                <li>
                  Your bank or card provider, who may be able to assist with a chargeback in certain
                  circumstances
                </li>
              </ul>

              <h4>13. Changes to This Policy</h4>
              <p>
                SPL Education &amp; Training reserves the right to update this Refund Policy at any
                time. The policy in effect at the time of your purchase will apply to that
                transaction.
              </p>
              <p className="text-muted-foreground text-xs">
                Last updated: March 2026 &middot; Next review: March 2027
              </p>
            </div>
          </section>

          <hr className="border-border" />

          {/* ── Complaint Policy ─────────────────────────────────────────── */}
          <section id="complaint" className="scroll-mt-24">
            <h2 className="mb-6 text-xl font-bold tracking-tight">Complaint Policy</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <h4>1. Purpose</h4>
              <p>
                SPL Education &amp; Training is committed to providing high-quality education and
                training services to all our learners, clients, and stakeholders. We value feedback
                and take all complaints seriously. This policy sets out how we receive, handle, and
                resolve complaints in a fair, transparent, and timely manner.
              </p>

              <h4>2. Scope</h4>
              <p>This policy applies to complaints received from:</p>
              <ul>
                <li>Individual learners (adults and school-age students)</li>
                <li>Parents and guardians of child learners</li>
                <li>Corporate clients and their employees</li>
                <li>Members of the public</li>
              </ul>

              <h4>3. What Is a Complaint?</h4>
              <p>
                A complaint is any expression of dissatisfaction about our services, staff, or
                processes that requires a formal response. This is distinct from:
              </p>
              <ul>
                <li>
                  General feedback or suggestions, which we also welcome and handle separately
                </li>
                <li>
                  Safeguarding concerns, which are handled exclusively under our Safeguarding Policy
                </li>
                <li>
                  Data protection concerns, which are handled under our Privacy Policy and escalated
                  to the ICO if required
                </li>
              </ul>

              <h4>4. Our Commitments</h4>
              <ul>
                <li>Treating all complainants with respect, fairness, and without prejudice</li>
                <li>Acknowledging complaints promptly</li>
                <li>Investigating complaints thoroughly and impartially</li>
                <li>Keeping complainants informed throughout the process</li>
                <li>Responding within the timeframes set out in this policy</li>
                <li>Keeping all complaint details confidential</li>
                <li>Learning from complaints to improve our services</li>
              </ul>

              <h4>5. How to Make a Complaint</h4>
              <ul>
                <li>By email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</li>
                <li>By post: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</li>
                <li>Via the complaints form on our website (where available)</li>
              </ul>
              <p>
                When submitting a complaint, please include your full name and contact details, a
                clear description of the issue and when it occurred, any relevant supporting
                information or evidence, and what outcome you are seeking.
              </p>

              <h4>6. Complaints Process Overview</h4>
              <div className="overflow-x-auto not-prose">
                <table className="w-full border border-border text-sm">
                  <thead>
                    <tr>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Stage</th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Who Handles It
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Timeframe
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Outcome
                      </th>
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
                      <td className="border px-3 py-2">Stage 2 – Formal</td>
                      <td className="border px-3 py-2">Business Owner / Manager</td>
                      <td className="border px-3 py-2">Within 10 working days</td>
                      <td className="border px-3 py-2">Written response issued</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">Stage 3 – Final Review</td>
                      <td className="border px-3 py-2">Senior Management / Owner</td>
                      <td className="border px-3 py-2">Within 15 working days</td>
                      <td className="border px-3 py-2">Final written decision</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">External</td>
                      <td className="border px-3 py-2">Relevant external body</td>
                      <td className="border px-3 py-2">Per external body timelines</td>
                      <td className="border px-3 py-2">Independent decision</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h4>7. Stage 1 – Informal Resolution</h4>
              <p>
                We encourage complainants to first raise concerns informally, as many issues can be
                resolved quickly and without the need for a formal process. If the matter cannot be
                resolved informally within 5 working days, the complaint will be escalated to Stage
                2.
              </p>

              <h4>8. Stage 2 – Formal Complaint</h4>
              <p>
                If the issue remains unresolved, the complainant may submit a formal written
                complaint. Upon receipt, we will:
              </p>
              <ul>
                <li>Send a written acknowledgement within 3 working days</li>
                <li>Assign the complaint to the Business Owner or a senior member of staff</li>
                <li>Conduct a thorough investigation</li>
                <li>Issue a full written response within 10 working days of acknowledgement</li>
              </ul>

              <h4>9. Stage 3 – Final Internal Review</h4>
              <p>
                If the complainant remains dissatisfied after Stage 2, they may request a final
                internal review in writing within 10 working days of receiving the Stage 2 response.
                A final written decision will be issued within 15 working days.
              </p>

              <h4>10. External Escalation</h4>
              <p>
                <strong>Data Protection — Information Commissioner&apos;s Office (ICO)</strong>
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

              <h4>11. Anonymous Complaints</h4>
              <p>
                We will consider anonymous complaints where sufficient information is provided to
                enable an investigation. However, we may be limited in our ability to fully
                investigate or provide feedback where the complainant cannot be identified.
              </p>

              <h4>12. Unreasonable or Persistent Complaints</h4>
              <p>
                We reserve the right to take appropriate action where complaints are found to be
                vexatious, repetitive, or abusive/threatening towards our staff.
              </p>

              <h4>13. Record Keeping</h4>
              <p>
                All complaints and their outcomes will be recorded and stored securely in accordance
                with our Privacy Policy and UK GDPR. Records will be retained for a minimum of 3
                years.
              </p>

              <h4>14. Policy Review</h4>
              <p>
                This policy will be reviewed annually or following any significant complaint or
                change in legislation.
              </p>
              <p className="text-muted-foreground text-xs">
                Last updated: March 2026 &middot; Next review: March 2027
              </p>
            </div>
          </section>

          <hr className="border-border" />

          {/* ── Safeguarding Policy ──────────────────────────────────────── */}
          <section id="safeguarding" className="scroll-mt-24">
            <h2 className="mb-6 text-xl font-bold tracking-tight">Safeguarding Policy</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <h4>1. Policy Statement</h4>
              <p>
                SPL Education &amp; Training is committed to safeguarding and promoting the welfare
                of all learners, particularly children and vulnerable adults. We believe that every
                individual has the right to learn and participate in education in a safe,
                supportive, and respectful environment.
              </p>
              <p>
                This policy has been developed in line with the following legislation and guidance:
              </p>
              <ul>
                <li>Children Act 1989 and 2004</li>
                <li>Safeguarding Vulnerable Groups Act 2006</li>
                <li>Working Together to Safeguard Children 2023</li>
                <li>Keeping Children Safe in Education 2023 (used as best practice guidance)</li>
                <li>Care Act 2014 (vulnerable adults)</li>
                <li>UK GDPR and Data Protection Act 2018</li>
                <li>Online Safety Act 2023</li>
              </ul>

              <h4>2. Scope</h4>
              <p>
                This policy covers all learners accessing SPL Education &amp; Training services,
                including:
              </p>
              <ul>
                <li>
                  Adults preparing for IELTS, ESOL, PTE, Life in the UK, and Driving Theory
                  examinations
                </li>
                <li>School-age children receiving English language tuition</li>
                <li>Corporate clients and their employees participating in training programmes</li>
              </ul>

              <h4>3. Definitions</h4>
              <h4>3.1 A Child</h4>
              <p>
                For the purposes of this policy, a child is any person under the age of 18 years.
              </p>
              <h4>3.2 A Vulnerable Adult</h4>
              <p>
                A vulnerable adult is any person aged 18 or over who may be at risk of harm due to
                mental or physical illness, disability, age, or other circumstances.
              </p>
              <h4>3.3 Abuse</h4>
              <p>Abuse can take many forms including:</p>
              <ul>
                <li>Physical abuse</li>
                <li>Emotional or psychological abuse</li>
                <li>Sexual abuse</li>
                <li>Neglect</li>
                <li>Financial or material abuse</li>
                <li>Online abuse or exploitation</li>
              </ul>

              <h4>4. Designated Safeguarding Lead (DSL)</h4>
              <p>
                SPL Education &amp; Training has appointed a Designated Safeguarding Lead (DSL) who
                is responsible for:
              </p>
              <ul>
                <li>Acting as the first point of contact for all safeguarding concerns</li>
                <li>Receiving and recording all safeguarding disclosures or concerns</li>
                <li>Referring concerns to the relevant statutory authorities where necessary</li>
                <li>Ensuring all staff receive appropriate safeguarding awareness</li>
                <li>Maintaining and reviewing this policy annually</li>
              </ul>
              <p>
                <strong>DSL Contact:</strong> Name: {DSL_NAME} &middot; Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}
              </p>

              <h4>5. Safer Recruitment</h4>
              <p>
                All staff and tutors who work with children or vulnerable adults will be subject to:
              </p>
              <ul>
                <li>
                  An enhanced Disclosure and Barring Service (DBS) check prior to commencing work
                </li>
                <li>Identity verification and reference checks</li>
                <li>An induction process that includes safeguarding training</li>
              </ul>

              <h4>6. Online Safety</h4>
              <p>
                As all our teaching and training is conducted online, we take online safety
                seriously:
              </p>
              <ul>
                <li>
                  All online sessions are conducted via secure, password-protected video platforms
                </li>
                <li>
                  One-to-one sessions involving children must be consented to in writing by a parent
                  or guardian
                </li>
                <li>
                  Tutors must not communicate with child learners via personal social media accounts
                  or messaging applications
                </li>
                <li>
                  Sessions involving minors should ideally be visible to a parent or guardian in the
                  same room
                </li>
                <li>
                  Recordings of sessions will only take place with explicit consent of all
                  participants
                </li>
                <li>Any inappropriate online behaviour must be reported to the DSL immediately</li>
              </ul>

              <h4>7. Recognising Signs of Abuse</h4>
              <ul>
                <li>Unexplained changes in behaviour, mood, or academic engagement</li>
                <li>Withdrawn, anxious, or fearful demeanour</li>
                <li>Disclosure of abuse directly or indirectly</li>
                <li>Signs of physical harm visible during online sessions</li>
                <li>Concerning content shared during online interactions</li>
              </ul>

              <h4>8. Responding to a Disclosure</h4>
              <p>If a learner discloses abuse or a concern arises, the member of staff must:</p>
              <ul>
                <li>Listen calmly and without judgement</li>
                <li>
                  Do not promise confidentiality — explain that you may need to share the
                  information to keep them safe
                </li>
                <li>Not ask leading questions or investigate the matter themselves</li>
                <li>Record what was said using the learner&apos;s own words as soon as possible</li>
                <li>Report the concern to the DSL without delay</li>
              </ul>
              <p>If there is immediate risk to life or safety, call 999 immediately.</p>

              <h4>9. Referral Procedures</h4>
              <p>The DSL will assess all concerns and where appropriate will make a referral to:</p>
              <ul>
                <li>
                  Local Authority Children&apos;s Social Care (for concerns relating to children)
                </li>
                <li>Adult Social Care (for concerns relating to vulnerable adults)</li>
                <li>The Police, where a crime may have been committed</li>
                <li>The NSPCC Helpline: 0808 800 5000</li>
              </ul>

              <h4>10. Confidentiality and Record Keeping</h4>
              <p>
                All safeguarding concerns, disclosures, and actions taken will be recorded and
                stored securely. Safeguarding records will be retained for a minimum of 25 years or
                until the child reaches the age of 25, whichever is longer.
              </p>

              <h4>11. Staff Training</h4>
              <ul>
                <li>Receive safeguarding awareness training as part of their induction</li>
                <li>Undertake refresher training every two years</li>
                <li>Be made aware of this policy and their responsibilities under it</li>
              </ul>

              <h4>12. Parental Consent</h4>
              <p>For all learners under the age of 18, SPL Education &amp; Training will:</p>
              <ul>
                <li>Obtain written consent from a parent or guardian prior to enrolment</li>
                <li>
                  Provide parents/guardians with a copy of this Safeguarding Policy on request
                </li>
                <li>
                  Keep parents/guardians informed about their child&apos;s progress and any concerns
                </li>
              </ul>

              <h4>13. Whistleblowing</h4>
              <p>
                Any member of staff who has concerns about the conduct of a colleague or the
                organisation&apos;s safeguarding practices is encouraged to raise these with the DSL
                or directly with the relevant statutory authority.
              </p>

              <h4>14. Policy Review</h4>
              <p>
                This policy will be reviewed annually, or sooner in the event of a significant
                change in legislation, guidance, or organisational circumstances.
              </p>
              <p className="text-muted-foreground text-xs">
                Last updated: March 2026 &middot; Next review: March 2027
              </p>
            </div>
          </section>

          <hr className="border-border" />

          {/* ── Cookie Policy ────────────────────────────────────────────── */}
          <section id="cookies" className="scroll-mt-24">
            <h2 className="mb-6 text-xl font-bold tracking-tight">Cookie Policy</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <h4>1. What Are Cookies?</h4>
              <p>
                Cookies are small text files placed on your device when you visit a website. They
                are widely used to make websites work efficiently, remember your preferences, and
                provide information to the website owner.
              </p>

              <h4>2. Legal Basis</h4>
              <p>
                Our use of cookies is governed by the UK Privacy and Electronic Communications
                Regulations (PECR) alongside the UK GDPR. Where cookies are non-essential, we will
                only place them on your device with your prior consent.
              </p>

              <h4>3. Types of Cookies We Use</h4>
              <h4>3.1 Strictly Necessary Cookies</h4>
              <p>
                These cookies are essential for our website to function and cannot be switched off.
              </p>
              <div className="overflow-x-auto not-prose">
                <table className="w-full border border-border text-sm">
                  <thead>
                    <tr>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Cookie Name
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Type</th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Purpose
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Duration
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border px-3 py-2">session_id</td>
                      <td className="border px-3 py-2">Essential</td>
                      <td className="border px-3 py-2">
                        Maintains your session while using the site
                      </td>
                      <td className="border px-3 py-2">Session</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">csrf_token</td>
                      <td className="border px-3 py-2">Essential</td>
                      <td className="border px-3 py-2">
                        Protects against cross-site request forgery attacks
                      </td>
                      <td className="border px-3 py-2">Session</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">cookie_consent</td>
                      <td className="border px-3 py-2">Essential</td>
                      <td className="border px-3 py-2">Stores your cookie consent preferences</td>
                      <td className="border px-3 py-2">12 months</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h4>3.2 Performance &amp; Analytics Cookies</h4>
              <p>
                These cookies allow us to count visits and see how visitors move around our website.
                They require your consent.
              </p>
              <div className="overflow-x-auto not-prose">
                <table className="w-full border border-border text-sm">
                  <thead>
                    <tr>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Cookie Name
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Type</th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Purpose
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Duration
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border px-3 py-2">_ga</td>
                      <td className="border px-3 py-2">Analytics</td>
                      <td className="border px-3 py-2">Google Analytics – distinguishes users</td>
                      <td className="border px-3 py-2">2 years</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">_ga_*</td>
                      <td className="border px-3 py-2">Analytics</td>
                      <td className="border px-3 py-2">
                        Google Analytics – maintains session state
                      </td>
                      <td className="border px-3 py-2">2 years</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">_gid</td>
                      <td className="border px-3 py-2">Analytics</td>
                      <td className="border px-3 py-2">
                        Google Analytics – distinguishes users (short-term)
                      </td>
                      <td className="border px-3 py-2">24 hours</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h4>3.3 Functional Cookies</h4>
              <p>
                These cookies enable enhanced functionality such as remembering your language
                preference. They require your consent.
              </p>
              <div className="overflow-x-auto not-prose">
                <table className="w-full border border-border text-sm">
                  <thead>
                    <tr>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Cookie Name
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Type</th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Purpose
                      </th>
                      <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">
                        Duration
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border px-3 py-2">lang_pref</td>
                      <td className="border px-3 py-2">Functional</td>
                      <td className="border px-3 py-2">Remembers your language preference</td>
                      <td className="border px-3 py-2">12 months</td>
                    </tr>
                    <tr>
                      <td className="border px-3 py-2">last_visit</td>
                      <td className="border px-3 py-2">Functional</td>
                      <td className="border px-3 py-2">Remembers when you last visited</td>
                      <td className="border px-3 py-2">6 months</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <h4>3.4 Marketing &amp; Targeting Cookies</h4>
              <p>
                At this time, SPL Education &amp; Training does not use marketing or targeting
                cookies. Should this change in the future, this policy will be updated accordingly.
              </p>

              <h4>4. Third-Party Cookies</h4>
              <p>Some cookies on our website are placed by third-party services. These include:</p>
              <ul>
                <li>Google Analytics (analytics and performance measurement)</li>
                <li>
                  Video conferencing platforms (e.g., Zoom, Microsoft Teams) if embedded on the site
                </li>
                <li>Payment processing services, if applicable</li>
              </ul>

              <h4>5. Cookie Consent</h4>
              <p>
                When you first visit our website, you will be shown a cookie consent banner. You can
                choose to accept all cookies, reject non-essential cookies, or manage your
                preferences individually.
              </p>
              <p>You can change or withdraw your consent at any time by:</p>
              <ul>
                <li>
                  Clicking the &ldquo;Cookie Settings&rdquo; link in the footer of our website
                </li>
                <li>Clearing cookies in your browser settings</li>
              </ul>

              <h4>6. Managing Cookies in Your Browser</h4>
              <ul>
                <li>Google Chrome: Settings &gt; Privacy and Security &gt; Cookies</li>
                <li>Mozilla Firefox: Options &gt; Privacy &amp; Security &gt; Cookies</li>
                <li>Microsoft Edge: Settings &gt; Privacy, Search and Services</li>
                <li>Safari: Preferences &gt; Privacy</li>
              </ul>

              <h4>7. Changes to This Policy</h4>
              <p>
                We may update this Cookie Policy from time to time to reflect changes in technology,
                legislation, or our practices.
              </p>

              <h4>8. Contact Us</h4>
              <p>If you have any questions about our use of cookies, please contact us:</p>
              <p>SPL Education &amp; Training &middot; Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</p>
              <p className="text-muted-foreground text-xs">
                Last updated: March 2026 &middot; Next review: March 2027
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
