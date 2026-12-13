import type { Metadata } from 'next'

import { FeaturedProgrammes } from '@/components/home/FeaturedProgrammes'
import { HeroSection } from '@/components/home/HeroSection'
import { HowItWorks } from '@/components/home/HowItWorks'
import StatsSection from '@/components/home/StatsSection'
import { TestimonialsSection } from '@/components/home/TestimonialsSection'
import { NewHeroSection } from '@/components/home/NewHeroSection'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Master English. Open Doors.',
  description:
    'SPL Education & Training offers accredited online English language courses including IELTS preparation, business English, and general English. Start your journey today.',
  keywords: [
    'British English education',
    'online English courses',
    'IELTS preparation',
    'business English',
    'English language training',
    'learn English online',
    'SPL Education & Training',
  ],
  alternates: {
    canonical: siteUrl,
  },
  openGraph: {
    title: 'Master English. Open Doors.',
    description:
      'Accredited online English language courses from SPL Education & Training. IELTS prep, business English, and more.',
    url: siteUrl,
    siteName: 'SPL Education & Training',
    type: 'website',
    images: [
      {
        url: `${siteUrl}/images/hero-bg.jpg`,
        width: 1200,
        height: 630,
        alt: 'SPL Education & Training',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Master English. Open Doors.',
    description:
      'Accredited online English language courses from SPL Education & Training.',
    images: [`${siteUrl}/images/hero-bg.jpg`],
  },
}

const HomePage = () => {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'SPL Education & Training',
    description:
      'Accredited online English language education platform offering IELTS preparation, business English, and general English courses.',
    url: siteUrl,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      availableLanguage: 'English',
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
      {/*<HeroSection />*/}
      <NewHeroSection/>
      <FeaturedProgrammes />
      <HowItWorks />
      <StatsSection />
      <TestimonialsSection />
    </>
  )
}

export default HomePage
