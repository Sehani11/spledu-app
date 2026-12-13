import type { Metadata } from 'next'

import { FaqAccordion } from '@/components/faq/FaqAccordion'
import { PageHeader } from '@/components/shared/PageHeader'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Find answers to common questions about SPL Education & Training courses, assessments, sessions, payments, and technical support.',
  alternates: {
    canonical: `${siteUrl}/faq`,
  },
  openGraph: {
    title: 'Frequently Asked Questions',
    description:
      'Find answers to common questions about SPL Education & Training.',
    type: 'website',
  },
}

const faqData = [
  {
    category: 'Getting Started',
    items: [
      {
        question: 'How do I register for SPL Education & Training?',
        answer:
          'You can register by clicking the "Get Started" button on our homepage. Fill in your details, verify your email address, and you\'ll be ready to explore our courses.',
      },
      {
        question: 'What happens after I register?',
        answer:
          'After registration and email verification, you can take our free AI-powered English assessment to determine your current level. Based on your results, we\'ll recommend the most suitable course for you.',
      },
      {
        question: 'What is the English assessment?',
        answer:
          'Our AI-powered assessment evaluates your English proficiency across reading, writing, listening, and grammar.',
      },
    ],
  },
  {
    category: 'Assessments',
    items: [
      {
        question: 'How does the AI assessment work?',
        answer:
          'The assessment uses AI technology to evaluate your English skills through a series of questions and tasks. It will provide an accurate measure of your proficiency.',
      },
      {
        question: 'How long does the assessment take?',
        answer:
          'The assessment typically takes 30-45 minutes to complete. We recommend completing it in one sitting in a quiet environment for the most accurate results.',
      },
      {
        question: 'Can I retake the assessment?',
        answer:
          'Yes, you can take the assessment again at any time.',
      },
    ],
  },
  {
    category: 'Sessions & Booking',
    items: [
      {
        question: 'How do I book a session?',
        answer:
          'Once you have signed up, you can book sessions through your dashboard. Select your preferred date and time from the available slots and submit a booking request.',
      },
      {
        question: 'How does session approval work?',
        answer:
          'After you submit a booking request, your tutor or an administrator will review and approve it. You\'ll receive a notification once your session is confirmed.',
      },
      {
        question: 'What platform is used for live sessions?',
        answer:
          'Live sessions are conducted via a third-party video conferencing platform. You\'ll receive a link to join. Ensure you have a stable internet connection and a quiet environment.',
      },
      {
        question: 'What is the cancellation policy?',
        answer:
          'Cancellations must be made at least 24 hours before the scheduled session. Late cancellations or no-shows may count as a completed session. Please reschedule through your dashboard as early as possible.',
      },
    ],
  },
  {
    category: 'Payments',
    items: [
      {
        question: 'How do I pay for my course?',
        answer:
          'We accept payments via manual bank transfer. After enrolling, you\'ll receive bank details and instructions. Submit your payment proof (receipt or screenshot) through your dashboard.',
      },
      {
        question: 'How long does payment verification take?',
        answer:
          'Our team manually verifies payments, which typically takes up to 48 hours. You\'ll receive a notification once your payment is approved and access is granted.',
      },
      {
        question: 'What if my payment is rejected?',
        answer:
          'If your payment is rejected, you\'ll receive a notification with the reason. Common issues include incorrect transfer amounts or unclear payment proof. You can resubmit with corrected information.',
      },
    ],
  },
  {
    category: 'Account & Profile',
    items: [
      {
        question: 'How do I update my profile?',
        answer:
          'Navigate to your profile settings from the dashboard. You can update your personal information, learning preferences, and notification settings at any time.',
      },
      {
        question: 'How do I reset my password?',
        answer:
          'Click "Forgot Password" on the login page and enter your registered email address. You\'ll receive a password reset link valid for a limited time.',
      },
      {
        question: 'How do I change my email address?',
        answer:
          'You can update your email address from your profile settings. You\'ll need to verify the new email address before the change takes effect.',
      },
    ],
  },
  {
    category: 'Technical Support',
    items: [
      {
        question: 'What are the browser requirements?',
        answer:
          'We support the latest versions of Chrome, Firefox, Safari, and Edge. For the best experience, we recommend using Google Chrome with a stable internet connection.',
      },
      {
        question: 'Is the platform available on mobile?',
        answer:
          'Yes, our platform is fully responsive and works on mobile devices and tablets. You can access all features through your mobile browser without needing to install an app.',
      },
      {
        question: 'Who do I contact for help?',
        answer:
          `For technical issues or general enquiries, please visit our Contact page or email ${process.env.NEXT_PUBLIC_CONTACT_EMAIL}. Our support team aims to respond within 24 hours.`,
      },
    ],
  },
]

// Build JSON-LD FAQ structured data for search engine rich results
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqData.flatMap((category) =>
    category.items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  ),
}

const FaqPage = () => {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <div className="mx-auto max-w-4xl px-4 py-8 lg:py-12">
        <PageHeader
          title="Frequently Asked Questions"
          description="Find answers to common questions about our courses, assessments, and services."
          breadcrumbs={[
            { label: 'Home', href: '/' },
            { label: 'FAQ' },
          ]}
        />

        <div className="mt-8">
          <FaqAccordion data={faqData} />
        </div>
      </div>
    </>
  )
}

export default FaqPage
