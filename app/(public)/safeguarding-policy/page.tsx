import type { Metadata } from 'next'

import { PageHeader } from '@/components/shared/PageHeader'
import { DSL_NAME } from '@/lib/constants/common'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Safeguarding Policy',
  description:
    'Read the Safeguarding Policy for SPL Education & Training, including learner protection, online safety, and safeguarding procedures.',
  alternates: {
    canonical: `${siteUrl}/safeguarding-policy`,
  },
  openGraph: {
    title: 'Safeguarding Policy',
    description: 'Safeguarding Policy for SPL Education & Training online learning platform.',
    type: 'website',
  },
}

const SafeguardingPolicyPage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Safeguarding Policy',
    description: 'Safeguarding Policy for SPL Education & Training online learning platform.',
    url: `${siteUrl}/safeguarding-policy`,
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
          title="Safeguarding Policy"
          description="Please read our safeguarding policy carefully."
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Safeguarding Policy' }]}
        />

        <div className="prose prose-sm dark:prose-invert mt-8 max-w-none sm:prose-base">
          <h2>1. Policy Statement</h2>
          <p>
            SPL Education & Training is committed to safeguarding and promoting the welfare of all
            learners, particularly children and vulnerable adults. We believe that every individual
            has the right to learn and participate in education in a safe, supportive, and
            respectful environment.
          </p>
          <p>
            This policy applies to all staff, tutors, contractors, volunteers, and anyone acting on
            behalf of SPL Education & Training, whether delivering services online or in person.
          </p>
          <p>This policy has been developed in line with the following legislation and guidance:</p>
          <ul>
            <li>Children Act 1989 and 2004</li>
            <li>Safeguarding Vulnerable Groups Act 2006</li>
            <li>Working Together to Safeguard Children 2023</li>
            <li>Keeping Children Safe in Education 2023 (used as best practice guidance)</li>
            <li>Care Act 2014 (vulnerable adults)</li>
            <li>UK GDPR and Data Protection Act 2018</li>
            <li>Online Safety Act 2023</li>
          </ul>
          <h2>2. Scope</h2>
          <p>
            This policy covers all learners accessing SPL Education & Training services, including:
          </p>
          <ul>
            <li>
              Adults preparing for IELTS, ESOL, PTE, Life in the UK, and Driving Theory examinations
            </li>
            <li>School-age children receiving English language tuition</li>
            <li>Corporate clients and their employees participating in training courses</li>
          </ul>
          <p>
            Services are delivered online via video conferencing platforms. This policy covers all
            online interactions between staff and learners.
          </p>
          <h2>3. Definitions</h2>
          <h3>3.1 A Child</h3>
          <p>For the purposes of this policy, a child is any person under the age of 18 years.</p>
          <h3>3.2 A Vulnerable Adult</h3>
          <p>
            A vulnerable adult is any person aged 18 or over who may be at risk of harm due to
            mental or physical illness, disability, age, or other circumstances that may affect
            their ability to protect themselves.
          </p>
          <h3>3.3 Abuse</h3>
          <p>Abuse can take many forms including:</p>
          <ul>
            <li>Physical abuse</li>
            <li>Emotional or psychological abuse</li>
            <li>Sexual abuse</li>
            <li>Neglect</li>
            <li>Financial or material abuse</li>
            <li>Online abuse or exploitation</li>
          </ul>
          <h2>4. Designated Safeguarding Lead (DSL)</h2>
          <p>
            SPL Education & Training has appointed a Designated Safeguarding Lead (DSL) who is
            responsible for:
          </p>
          <ul>
            <li>Acting as the first point of contact for all safeguarding concerns</li>
            <li>Receiving and recording all safeguarding disclosures or concerns</li>
            <li>Referring concerns to the relevant statutory authorities where necessary</li>
            <li>Ensuring all staff receive appropriate safeguarding awareness</li>
            <li>Maintaining and reviewing this policy annually</li>
          </ul>
          <p>
            <strong>DSL Contact Details:</strong>
          </p>
          <p>Name: {DSL_NAME}</p>
          <p>Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}</p>
          <p>Address: {process.env.NEXT_PUBLIC_CONTACT_ADDRESS}</p>
          <h2>5. Safer Recruitment</h2>
          <p>
            SPL Education & Training is committed to safe recruitment practices. All staff and
            tutors who work with children or vulnerable adults will be subject to:
          </p>
          <ul>
            <li>An enhanced Disclosure and Barring Service (DBS) check prior to commencing work</li>
            <li>Identity verification and reference checks</li>
            <li>An induction process that includes safeguarding training</li>
          </ul>
          <p>
            DBS checks will be renewed at least every three years or sooner where concerns arise.
          </p>
          <h2>6. Online Safety</h2>
          <p>
            As all our teaching and training is conducted online, we take online safety seriously
            and have the following measures in place:
          </p>
          <ul>
            <li>
              All online sessions are conducted via secure, password-protected video platforms
            </li>
            <li>
              One-to-one sessions involving children must be consented to in writing by a parent or
              guardian
            </li>
            <li>
              Tutors must not communicate with child learners via personal social media accounts or
              messaging applications
            </li>
            <li>
              Sessions involving minors should ideally be visible to a parent or guardian in the
              same room
            </li>
            <li>
              Recordings of sessions will only take place with explicit consent of all participants
              and parents/guardians where applicable
            </li>
            <li>Any inappropriate online behaviour must be reported to the DSL immediately</li>
          </ul>
          <p>
            We align with the guidance set out in the UK's Online Safety Act 2023 and take a
            proactive approach to safeguarding learners in digital environments.
          </p>
          <h2>7. Recognising Signs of Abuse</h2>
          <p>
            All staff should be alert to the following indicators that a learner may be experiencing
            abuse or harm:
          </p>
          <ul>
            <li>Unexplained changes in behaviour, mood, or academic engagement</li>
            <li>Withdrawn, anxious, or fearful demeanour</li>
            <li>Disclosure of abuse directly or indirectly</li>
            <li>Signs of physical harm visible during online sessions</li>
            <li>Concerning content shared during online interactions</li>
          </ul>
          <p>
            Staff must not ignore any concern, however minor it may seem. All concerns must be
            reported to the DSL.
          </p>
          <h2>8. Responding to a Disclosure</h2>
          <p>If a learner discloses abuse or a concern arises, the member of staff must:</p>
          <ul>
            <li>Listen calmly and without judgement</li>
            <li>
              Do not promise confidentiality — explain that you may need to share the information to
              keep them safe
            </li>
            <li>Not ask leading questions or investigate the matter themselves</li>
            <li>Record what was said using the learner’s own words as soon as possible</li>
            <li>Report the concern to the DSL without delay</li>
          </ul>
          <p>If there is immediate risk to life or safety, call 999 immediately.</p>
          <h2>9. Referral Procedures</h2>
          <p>The DSL will assess all concerns and where appropriate will make a referral to:</p>
          <ul>
            <li>Local Authority Children's Social Care (for concerns relating to children)</li>
            <li>Adult Social Care (for concerns relating to vulnerable adults)</li>
            <li>The Police, where a crime may have been committed</li>
            <li>The NSPCC Helpline: 0808 800 5000</li>
          </ul>
          <p>
            Referrals will be made in accordance with local safeguarding partnership procedures and
            will be documented securely.
          </p>
          <h2>10. Confidentiality and Record Keeping</h2>
          <p>
            All safeguarding concerns, disclosures, and actions taken will be recorded and stored
            securely in line with our Privacy Policy and UK GDPR. Records will only be shared with
            those who need to know in order to protect the individual concerned.
          </p>
          <p>
            Safeguarding records will be retained for a minimum of 25 years or until the child
            reaches the age of 25, whichever is longer, in line with best practice guidance
          </p>
          <h2>11. Staff Training</h2>
          <p>All staff and tutors at SPL Education & Training will:</p>
          <ul>
            <li>Receive safeguarding awareness training as part of their induction</li>
            <li>Undertake refresher training every two years</li>
            <li>Be made aware of this policy and their responsibilities under it</li>
          </ul>
          <h2>12. Parental Consent</h2>
          <p>For all learners under the age of 18, SPL Education & Training will:</p>
          <ul>
            <li>Obtain written consent from a parent or guardian prior to enrolment</li>
            <li>Provide parents/guardians with a copy of this Safeguarding Policy on request</li>
            <li>
              Keep parents/guardians informed about their child's progress and any concerns, unless
              doing so would put the child at greater risk
            </li>
          </ul>
          <h2>13. Whistleblowing</h2>
          <p>
            Any member of staff who has concerns about the conduct of a colleague or the
            organisation's safeguarding practices is encouraged to raise these with the DSL or
            directly with the relevant statutory authority. Staff will not face any detriment for
            raising concerns in good faith.
          </p>
          <h2>14. Policy Review</h2>
          <p>
            This policy will be reviewed annually, or sooner in the event of a significant change in
            legislation, guidance, or organisational circumstances.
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

export default SafeguardingPolicyPage
