import { Globe, Megaphone, MessageSquare, Presentation, Target, Users } from 'lucide-react'

import { ComingSoon } from '@/components/shared/ComingSoon'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'

const features = [
  {
    icon: Users,
    title: 'Team Training',
    description:
      'Tailored group training courses for teams of 5 to 500+. Customised content based on your industry and objectives.',
  },
  {
    icon: Presentation,
    title: 'Presentation Skills',
    description:
      'Help your team deliver compelling presentations in English. From pitch decks to board meetings.',
  },
  {
    icon: Globe,
    title: 'Cross-Cultural Communication',
    description:
      'Navigate cultural differences in global business. Build stronger relationships with international partners.',
  },
  {
    icon: Megaphone,
    title: 'Leadership Communication',
    description:
      'Strong leadership communication methods to boost performance of your management to achieve clear goals and efficiency.',
  },
  {
    icon: Target,
    title: 'Customised Curriculum',
    description:
      'Bespoke course content aligned with your business goals, industry terminology, and communication needs.',
  },
  {
    icon: MessageSquare,
    title: 'Workplace Communication',
    description:
      'A solid training for all staff to achieve increased productivity through clear, concise and timely communication.',
  },
]

const plans = [
  {
    name: 'Starter',
    price: '299',
    period: 'per month',
    features: [
      'Up to 10 users',
      'General business English',
      'Monthly progress reports',
      'Email support',
    ],
  },
  {
    name: 'Professional',
    price: '599',
    period: 'per month',
    features: [
      'Up to 50 users',
      'Custom curriculum',
      'Weekly progress reports',
      'Dedicated tutor',
      'Priority support',
    ],
    popular: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'contact us',
    features: [
      'Unlimited users',
      'Fully bespoke content',
      'Real-time analytics',
      'Account manager',
      'LMS integration',
      'On-site training',
    ],
  },
]

const CorporateTrainingPage = async () => {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 lg:py-12">
      <PageHeader
        title="Corporate Training"
        description="Transform your team's essential workplace and professional skills with our tailored corporate training solutions."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Corporate Training' }]}
      />

      <ComingSoon />

      <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => (
          <Card key={feature.title} className="gap-0 py-0 transition-shadow hover:shadow-md">
            <CardContent className="flex flex-col gap-3 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <feature.icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">{feature.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export default CorporateTrainingPage
