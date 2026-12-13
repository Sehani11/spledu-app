'use client'

import Link from 'next/link'

import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle } from 'lucide-react'

import FloatingBadge from './FloatingBadge'

const MarketingCTA = () => (
  <section className="relative overflow-hidden bg-gradient-to-r from-[var(--color-primary-800)] via-[var(--color-primary-700)] to-[var(--color-primary-800)] py-24">
    <div
      className="animate-gradient absolute inset-0 bg-gradient-to-r from-[var(--color-primary-900)] via-[var(--color-primary-600)] to-[var(--color-primary-900)]"
      style={{ backgroundSize: '200% 200%' }}
    />

    <div className="relative mx-auto max-w-3xl px-4 text-center lg:px-8">
      {/* Floating badge top-right */}
      <div className="absolute -right-4 -top-2 hidden lg:block">
        <FloatingBadge text="Free Assessment ✓" />
      </div>

      <motion.h2
        className="heading-2 text-white"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        Your Journey Starts Today
      </motion.h2>

      <motion.p
        className="text-body-lg mx-auto mt-6 max-w-xl text-white/80"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay: 0.15 }}
      >
        Take our free AI-powered assessment — 5 minutes, no sign-up needed. Get your CEFR level and
        a personalised course recommendation instantly.
      </motion.p>

      {/* CTAs */}
      <motion.div
        className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay: 0.3 }}
      >
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/assessment"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-500)] px-10 py-4 text-base font-semibold text-[var(--color-primary-900)] shadow-[var(--shadow-brand)] transition-all hover:bg-[var(--color-accent-400)]"
          >
            Take Free Assessment — It&apos;s Free
            <ArrowRight className="h-4 w-4" />
          </Link>
        </motion.div>
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/programmes"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 text-base font-medium text-white transition-all hover:bg-white/10"
          >
            View All Courses
          </Link>
        </motion.div>
      </motion.div>

      {/* Trust signals */}
      <motion.div
        className="text-caption mt-8 flex flex-wrap items-center justify-center gap-4 text-white/60"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay: 0.45 }}
      >
        <span className="flex items-center gap-1">
          <CheckCircle className="h-3.5 w-3.5" /> No credit card
        </span>
        <span className="flex items-center gap-1">
          <CheckCircle className="h-3.5 w-3.5" /> Results in 5 minutes
        </span>
        <span className="flex items-center gap-1">
          <CheckCircle className="h-3.5 w-3.5" /> 10,000+ learners
        </span>
      </motion.div>
    </div>
  </section>
)

export default MarketingCTA
