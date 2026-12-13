'use client'

import Link from 'next/link'

import { motion } from 'framer-motion'
import { BookOpen, Briefcase, Building2, GraduationCap, Heart, Landmark } from 'lucide-react'

import ScrollReveal from '@/components/shared/ScrollReveal'

const programmes = [
  {
    title: 'IELTS Preparation',
    description: 'Achieve your target band score with expert strategies and practice tests.',
    icon: GraduationCap,
    level: 'Intermediate',
    delivery: 'Live',
    price: '£449',
    gradient: 'from-[var(--color-primary-700)] to-[var(--color-primary-500)]',
  },
  {
    title: 'Business English',
    description: 'Master professional communication, presentations, and negotiation skills.',
    icon: Briefcase,
    level: 'Intermediate',
    delivery: 'Live',
    price: '£349',
    gradient: 'from-[#2563eb] to-[#38bdf8]',
  },
  {
    title: 'Life in the UK',
    description: 'Prepare for the Life in the UK test with comprehensive coverage.',
    icon: Landmark,
    level: 'Beginner',
    delivery: 'Self-paced',
    price: '£149',
    gradient: 'from-[#1e40af] to-[#6366f1]',
  },
  {
    title: 'OET for Nurses',
    description: 'Targeted OET preparation for nursing professionals with mock exams.',
    icon: Heart,
    level: 'Advanced',
    delivery: 'Live',
    price: '£499',
    gradient: 'from-[#0f766e] to-[#2dd4bf]',
  },
  {
    title: 'General English (A1-C2)',
    description: 'Comprehensive course covering all proficiency levels from beginner to advanced.',
    icon: BookOpen,
    level: 'Beginner',
    delivery: 'Self-paced',
    price: '£199',
    gradient: 'from-[#4338ca] to-[#818cf8]',
  },
  {
    title: 'Corporate Communication',
    description: "Transform your team's English communication skills for the workplace.",
    icon: Building2,
    level: 'Advanced',
    delivery: 'Live',
    price: '£599',
    gradient: 'from-[#0e7490] to-[#22d3ee]',
  },
]

const MarketingProgrammes = () => (
  <section className="bg-base py-24">
    <div className="mx-auto max-w-7xl px-4 lg:px-8">
      <div className="text-center">
        <h2 className="heading-3 text-primary-color">Everything You Need to Succeed</h2>
        <p className="body-text-md text-secondary-color mx-auto mt-4 max-w-2xl">
          Choose your path — from beginner to professional
        </p>
      </div>

      {/* Horizontal scroll on mobile, 3-col grid on desktop */}
      <div className="mt-14 flex gap-6 overflow-x-auto pb-4 lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
        {programmes.map((prog, i) => (
          <ScrollReveal key={prog.title} delay={i * 0.075}>
            <motion.div
              className="group min-w-[300px] flex-shrink-0 cursor-pointer rounded-2xl border border-[var(--color-border-default)] bg-white transition-all duration-300 lg:min-w-0"
              whileHover={{ scale: 1.03, y: -4 }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              {/* Gradient strip */}
              <div className={`h-2 rounded-t-2xl bg-gradient-to-r ${prog.gradient}`} />

              <div className="p-6">
                {/* Icon */}
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-50)]">
                  <prog.icon className="h-6 w-6 text-[var(--color-brand-primary)]" />
                </div>

                {/* Title & desc */}
                <h3 className="heading-6 text-primary-color mt-4">{prog.title}</h3>
                <p className="body-text-sm text-secondary-color mt-2">{prog.description}</p>

                {/* Badges */}
                <div className="mt-4 flex gap-2">
                  <span className="rounded-full bg-[var(--color-primary-50)] px-3 py-1 body-text-xs font-medium text-[var(--color-brand-primary)]">
                    {prog.level}
                  </span>
                  <span className="rounded-full bg-[var(--color-neutral-100)] px-3 py-1 body-text-xs font-medium text-[var(--color-neutral-600)]">
                    {prog.delivery}
                  </span>
                </div>

                {/* Price */}
                <p className="heading-6 text-brand mt-4">{prog.price}</p>

                {/* CTA */}
                <Link
                  href="/programmes"
                  className="mt-4 flex w-full items-center justify-center rounded-lg bg-brand py-2.5 body-text-sm font-medium text-inverse transition-all hover:opacity-90"
                >
                  Enrol Now →
                </Link>
              </div>
            </motion.div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
)

export default MarketingProgrammes
