'use client'

import { Globe, GraduationCap, Star, Users } from 'lucide-react'

import AnimatedCounter from '@/components/shared/AnimatedCounter'
import ScrollReveal from '@/components/shared/ScrollReveal'

const stats = [
  {
    value: 10000,
    suffix: '+',
    label: 'Learners',
    icon: Users,
  },
  {
    value: 94,
    suffix: '%',
    label: 'IELTS Pass Rate',
    icon: GraduationCap,
  },
  {
    value: 50,
    suffix: '+',
    label: 'Countries',
    icon: Globe,
  },
  {
    value: 4.9,
    suffix: '★',
    label: 'Rating',
    icon: Star,
    isDecimal: true,
  },
]

const MarketingStats = () => (
  <section className="bg-[var(--color-primary-50)] py-20">
    <div className="mx-auto max-w-7xl px-4 lg:px-8">
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <ScrollReveal key={stat.label} delay={i * 0.1}>
            <div className="flex flex-col items-center rounded-2xl bg-white p-8 text-center shadow-[var(--shadow-sm)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)]">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-primary-100)]">
                <stat.icon className="h-7 w-7 text-[var(--color-brand-primary)]" />
              </div>
              <div className="heading-3 mt-4 text-brand">
                {stat.isDecimal ? (
                  <span>
                    {stat.value}
                    {stat.suffix}
                  </span>
                ) : (
                  <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                )}
              </div>
              <p className="body-text-md text-secondary-color mt-1">{stat.label}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
)

export default MarketingStats
