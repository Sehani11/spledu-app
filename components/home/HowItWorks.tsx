'use client'

import { BookOpen, Calendar, ClipboardCheck } from 'lucide-react'

import { useInView } from '@/hooks/useInView'

import { cn } from '@/lib/utils'

const steps = [
  {
    icon: ClipboardCheck,
    title: 'Take Assessment',
    description:
      'Complete our free AI-powered English assessment to discover your current CEFR Level/IELTS Band score and identify areas for improvement in under 10 minutes.',
    gradient: 'from-[#004D4D] to-[#00706f]',
    bg: 'bg-white/10',
    iconColor: 'text-white',
    borderColor: 'border-white/20',
    number: '01',
  },
  {
    icon: Calendar,
    title: 'Schedule Live Session',
    description:
      'Book your personalized live session with an expert tutor at a time that suits your schedule.',
    gradient: 'from-[#1a5e8a] to-[#2969a3]',
    bg: 'bg-white/10',
    iconColor: 'text-white',
    borderColor: 'border-white/20',
    number: '02',
  },
  {
    icon: BookOpen,
    title: 'Start Learning',
    description:
      'Join your live session with your dedicated tutor and begin your personalized English learning journey with expert guidance and real-time feedback.',
    gradient: 'from-[#1E73BE] to-[#2980c9]',
    bg: 'bg-white/10',
    iconColor: 'text-white',
    borderColor: 'border-white/20',
    number: '03',
  },
]

export const HowItWorks = () => {
  const [sectionRef, sectionInView] = useInView()

  return (
    <section
      ref={sectionRef}
      className="relative py-24"
      style={{
        background: 'linear-gradient(180deg, #004d4d 0%, #003f4a 25%, #1a5e8a 60%, #1e73be 100%)',
      }}
    >
      {/* Decorative animated orbs — teal + blue + gold brand palette */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-float absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#F4B400]/10 blur-3xl" />
        <div className="animate-float-delayed absolute -right-20 bottom-20 h-96 w-96 rounded-full bg-[#004D4D]/20 blur-3xl" />
        <div className="animate-float-slow absolute left-1/3 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1E73BE]/15 blur-3xl" />

        {/* Subtle dot-grid texture */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 lg:px-8">
        {/* ── Header ── */}
        <div className="text-center">
          <span
            className={cn(
              'scroll-fade-up mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 body-text-sm font-medium text-white hidden',
              sectionInView && 'in-view',
            )}
          >
            Simple Process
          </span>

          <h2
            className={cn(
              'scroll-fade-up stagger-1 mt-2 heading-5 font-bold tracking-tight text-white text-balance lg:heading-4',
              sectionInView && 'in-view',
            )}
          >
            Three Steps to{' '}
            <span className="animate-gradient bg-linear-to-r from-[#F4B400] via-[#ffd54f] to-[#F4B400] bg-clip-text text-transparent">
              Fluency
            </span>
          </h2>

          <p
            className={cn(
              'scroll-fade-up stagger-2 mx-auto mt-4 max-w-2xl text-white leading-relaxed body-text-md',
              sectionInView && 'in-view',
            )}
          >
            Our streamlined process makes it easy to find and start the perfect English course for
            you.
          </p>
        </div>

        {/* ── Cards ── */}
        <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-3 relative">
          {steps.map((step, i) => (
            <button
              key={step.title}
              type="button"
              aria-label={`${step.number} ${step.title} — ${step.description}`}
              className={cn(
                'scroll-scale-in group relative overflow-hidden rounded-2xl border border-white/15 bg-white/8 p-8 backdrop-blur-sm transition-all duration-300 will-change-transform motion-reduce:transform-none',
                'hover:-translate-y-2 hover:scale-105 hover:shadow-2xl hover:shadow-black/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                'flex flex-col h-full min-h-65',
                i === 0 && 'stagger-1',
                i === 1 && 'stagger-2',
                i === 2 && 'stagger-3',
                sectionInView && 'in-view',
              )}
            >
              {/* Step number watermark */}
              <span
                className="absolute right-6 top-6 select-none font-bold pointer-events-none text-white/8 transition-transform duration-300 z-10"
                style={{ fontSize: '3.25rem', lineHeight: 1 }}
              >
                {step.number}
              </span>

              {/* Icon container — with soft inner surface */}
              <div
                className={cn(
                  'relative inline-flex items-center justify-center rounded-xl p-0.5 transition-transform duration-300 group-hover:scale-110 group-focus-visible:scale-110 mt-2',
                )}
                aria-hidden="true"
              >
                <div
                  className={cn(
                    'flex h-14 w-14 items-center justify-center rounded-md shadow-md transform transition-all duration-300 group-hover:-translate-y-1',
                    step.bg,
                    step.borderColor,
                  )}
                >
                  <step.icon className={cn('h-7 w-7', step.iconColor)} />
                </div>
              </div>

              {/* Title — animates in with stagger */}
              <h3
                className={cn(
                  'scroll-fade-up relative mt-6 text-lg font-semibold text-white',
                  i === 0 && 'stagger-2',
                  i === 1 && 'stagger-3',
                  i === 2 && 'stagger-4',
                  sectionInView && 'in-view',
                )}
              >
                {step.title}
              </h3>

              {/* Description — animates in one beat after title */}
              <p
                className={cn(
                  'scroll-fade-up relative mt-3 text-sm text-white leading-relaxed flex-1',
                  i === 0 && 'stagger-3',
                  i === 1 && 'stagger-4',
                  i === 2 && 'stagger-4',
                  sectionInView && 'in-view',
                )}
              >
                {step.description}
              </p>

              {/* Gold accent bar reveal at bottom on hover */}
              <div className="mt-6 h-0.5 origin-left scale-x-0 bg-linear-to-r from-[#F4B400] to-[#ffd54f] transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100" />
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
