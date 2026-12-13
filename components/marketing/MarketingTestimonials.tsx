'use client'

import { Star } from 'lucide-react'

import ScrollReveal from '@/components/shared/ScrollReveal'

const testimonials = [
  {
    name: 'Priya Mendis',
    country: '🇱🇰 Sri Lanka',
    programme: 'IELTS Preparation',
    initials: 'PM',
    quote:
      'I achieved an IELTS band score of 7.5 in just 8 weeks — far beyond my expectations. The tutors were incredibly supportive and the practice tests were invaluable.',
  },
  {
    name: 'James Okonkwo',
    country: '🇳🇬 Nigeria',
    programme: 'Business English',
    initials: 'JO',
    quote:
      'The Business English course completely transformed my professional communication. I now lead international meetings with confidence at my company.',
  },
  {
    name: 'Ananya Sharma',
    country: '🇮🇳 India',
    programme: 'Life in the UK',
    initials: 'AS',
    quote:
      'I passed the Life in the UK test on my first attempt thanks to this course. The study materials were comprehensive and the mock tests were spot on.',
  },
]

const MarketingTestimonials = () => (
  <section className="bg-gradient-to-b from-[var(--color-primary-900)] to-[var(--color-neutral-900)] py-24">
    <div className="mx-auto max-w-7xl px-4 lg:px-8">
      <div className="text-center">
        <h2 className="heading-3 text-white">Real Learners. Real Results.</h2>
        <p className="text-body text-white/60 mx-auto mt-4 max-w-2xl">
          Hear from learners who transformed their careers and lives
        </p>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
        {testimonials.map((t, i) => (
          <ScrollReveal key={t.name} delay={i * 0.1}>
            <div className="rounded-2xl border border-white/20 bg-white/10 p-8 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-white/15">
              {/* Stars */}
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, j) => (
                  <Star
                    key={j}
                    className="h-4 w-4 fill-[var(--color-accent-400)] text-[var(--color-accent-400)]"
                  />
                ))}
              </div>

              {/* Quote */}
              <p className="body-text-lg mt-6 leading-relaxed text-white/90">
                &ldquo;{t.quote}&rdquo;
              </p>

              {/* Author */}
              <div className="mt-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-brand-primary)] body-text-sm font-semibold text-white">
                  {t.initials}
                </div>
                <div>
                  <p className="body-text-sm font-medium text-white">{t.name}</p>
                  <p className="body-text-xs text-white/60">{t.country}</p>
                </div>
                <span className="ml-auto rounded-full bg-white/10 px-3 py-1 body-text-xs font-medium text-white/70">
                  {t.programme}
                </span>
              </div>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </div>
  </section>
)

export default MarketingTestimonials
