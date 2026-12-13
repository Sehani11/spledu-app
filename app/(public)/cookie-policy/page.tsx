import type { Metadata } from 'next'

import { PageHeader } from '@/components/shared/PageHeader'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description:
    'Read the Cookie Policy for SPL Education & Training, including how cookies are used and how you can control them.',
  alternates: {
    canonical: `${siteUrl}/cookie-policy`,
  },
  openGraph: {
    title: 'Cookie Policy',
    description: 'Cookie Policy for SPL Education & Training website.',
    type: 'website',
  },
}

const CookiePolicyPage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Cookie Policy',
    description: 'Cookie Policy for SPL Education & Training website.',
    url: `${siteUrl}/cookie-policy`,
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
          title="Cookie Policy"
          description="Learn how we use cookies and how you can manage them."
          breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Cookie Policy' }]}
        />

        <div className="prose prose-sm dark:prose-invert mt-8 max-w-none sm:prose-base">
          <h2>1. What Are Cookies?</h2>
          <p>
            Cookies are small text files that are placed on your device (computer, tablet, or
            smartphone) when you visit a website. They are widely used to make websites work
            efficiently, remember your preferences, and provide information to the website owner.
          </p>
          <p>
            This Cookie Policy explains what cookies we use on the SPL Education & Training website,
            why we use them, and how you can control them.
          </p>

          <h2>2. Legal Basis</h2>
          <p>
            Our use of cookies is governed by the UK Privacy and Electronic Communications
            Regulations (PECR) alongside the UK General Data Protection Regulation (UK GDPR). Where
            cookies are non-essential, we will only place them on your device with your prior
            consent.
          </p>

          <h2>3. Types of Cookies We Use</h2>
          <p>We use the following categories of cookies on our website:</p>

          <h3>3.1 Strictly Necessary Cookies</h3>
          <p>
            These cookies are essential for our website to function and cannot be switched off. They
            do not require your consent. They are usually set in response to actions you take, such
            as logging in or filling in forms.
          </p>
          <table className="w-full border border-border text-sm">
            <thead>
              <tr>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Cookie Name</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Type</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Purpose</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-3 py-2">session_id</td>
                <td className="border px-3 py-2">Essential</td>
                <td className="border px-3 py-2">Maintains your session while using the site</td>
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

          <h3>3.2 Performance & Analytics Cookies</h3>
          <p>
            These cookies allow us to count visits and see how visitors move around our website. All
            information collected is aggregated and anonymous. These cookies require your consent.
          </p>
          <table className="w-full border border-border text-sm">
            <thead>
              <tr>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Cookie Name</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Type</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Purpose</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Duration</th>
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
                <td className="border px-3 py-2">Google Analytics – maintains session state</td>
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

          <h3>3.3 Functional Cookies</h3>
          <p>
            These cookies enable enhanced functionality such as remembering your language
            preference. They require your consent.
          </p>
          <table className="w-full border border-border text-sm">
            <thead>
              <tr>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Cookie Name</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Type</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Purpose</th>
                <th className="border px-3 py-2 text-left bg-[#1F3864] text-white">Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-3 py-2 pl-2">lang_pref</td>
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

          <h3>3.4 Marketing & Targeting Cookies</h3>
          <p>
            At this time, SPL Education & Training does not use marketing or targeting cookies.
            Should this change in the future, this policy will be updated accordingly and your
            consent will be sought.
          </p>

          <h2>4. Third-Party Cookies</h2>
          <p>Some cookies on our website are placed by third-party services. These include:</p>
          <ul>
            <li>Google Analytics (analytics and performance measurement)</li>
            <li>
              Video conferencing platforms (e.g., Zoom, Microsoft Teams) if embedded on the site
            </li>
            <li>Payment processing services, if applicable</li>
          </ul>
          <p>
            Third-party providers have their own cookie and privacy policies, and we encourage you
            to review them.
          </p>

          <h2>5. Cookie Consent</h2>
          <p>
            When you first visit our website, you will be shown a cookie consent banner. You can
            choose to accept all cookies, reject non-essential cookies, or manage your preferences
            individually.
          </p>
          <p>You can change or withdraw your consent at any time by:</p>
          <ul>
            <li>Clicking the "Cookie Settings" link in the footer of our website</li>
            <li>Clearing cookies in your browser settings</li>
          </ul>
          <p>
            Please note that disabling certain cookies may affect the functionality of our website.
          </p>

          <h2>6. Managing Cookies in Your Browser</h2>
          <p>
            Most web browsers allow you to control cookies through their settings. You can set your
            browser to refuse cookies, delete existing cookies, or alert you when new cookies are
            placed:
          </p>
          <ul>
            <li>Google Chrome: Settings &gt; Privacy and Security &gt; Cookies</li>
            <li>Mozilla Firefox: Options &gt; Privacy &amp; Security &gt; Cookies</li>
            <li>Microsoft Edge: Settings &gt; Privacy, Search and Services</li>
            <li>Safari: Preferences &gt; Privacy</li>
          </ul>
          <p>
            You can also opt out of Google Analytics specifically by installing the Google Analytics
            Opt-out Browser Add-on available at tools.google.com/dlpage/gaoptout.
          </p>

          <h2>7. Changes to This Policy</h2>
          <p>
            We may update this Cookie Policy from time to time to reflect changes in technology,
            legislation, or our practices. Any updates will be posted on this page with a revised
            date.
          </p>

          <h2>8. Contact Us</h2>
          <p>If you have any questions about our use of cookies, please contact us:</p>
          <p>
            SPL Education & Training
            <br />
            Email: {process.env.NEXT_PUBLIC_CONTACT_EMAIL}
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

export default CookiePolicyPage
