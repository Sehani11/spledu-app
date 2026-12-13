'use client'

import { Award, Globe, GraduationCap, Users } from 'lucide-react'

import AnimatedCounter from '@/components/shared/AnimatedCounter'
import ScrollReveal from '@/components/shared/ScrollReveal'

const stats = [
  { value: 100, suffix: '%', label: 'Live & Online', icon: Globe },
  { value: 1, suffix: '-on-1', label: 'Personal Sessions', icon: Users },
  { value: 94, suffix: '%', label: 'Pass Rate', icon: GraduationCap },
  { value: 24, suffix: '/7', label: 'Learning Support', icon: Award },
]

const StatsSection = () => (
  <section className="bg-gradient-to-r from-[var(--color-primary-900)] to-[var(--color-primary-800)] py-20">
    <div className="mx-auto max-w-7xl px-4 lg:px-8">
      <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <ScrollReveal key={stat.label} delay={i * 0.1}>
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
                <stat.icon className="h-7 w-7 text-[var(--color-accent-400)]" />
              </div>
              <div className="mt-4 heading-5 font-bold text-white lg:heading-4">
                <AnimatedCounter target={stat.value} suffix={stat.suffix} />
              </div>
              <p className="mt-1 body-text-sm text-white">{stat.label}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
)

export default StatsSection
