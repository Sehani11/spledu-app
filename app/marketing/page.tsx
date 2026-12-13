import type { Metadata } from 'next'

import MarketingCTA from '@/components/marketing/MarketingCTA'
import MarketingFooter from '@/components/marketing/MarketingFooter'
import MarketingHero from '@/components/marketing/MarketingHero'
import MarketingProgrammes from '@/components/marketing/MarketingProgrammes'
import MarketingStats from '@/components/marketing/MarketingStats'
import MarketingTestimonials from '@/components/marketing/MarketingTestimonials'

export const metadata: Metadata = {
  title: 'SPL Education & Training — Master English. Open Doors.',
  description:
    'World-class English language training. IELTS, Business English, Corporate Training & more. Start with a free AI-powered assessment.',
  openGraph: {
    title: 'SPL Education & Training — Master English. Open Doors.',
    description: 'World-class English language training for global learners.',
    url: 'https://spleducation.com/marketing',
    siteName: 'SPL Education & Training',
    images: [
      {
        url: '/og-marketing.png',
        width: 1200,
        height: 630,
        alt: 'SPL Education & Training',
      },
    ],
    locale: 'en_GB',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SPL Education & Training — Master English. Open Doors.',
    description: 'World-class English language training for global learners.',
    images: ['/og-marketing.png'],
  },
  keywords: [
    'IELTS',
    'English language training',
    'Business English',
    'OET',
    'Life in the UK',
    'online learning',
    'British education',
  ],
}

const MarketingPage = () => (
  <main className="overflow-x-hidden">
    <MarketingHero />
    <MarketingStats />
    <MarketingProgrammes />
    <MarketingTestimonials />
    <MarketingCTA />
    <MarketingFooter />
  </main>
)

export default MarketingPage
