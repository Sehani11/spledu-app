'use client'

import Link from 'next/link'

import { motion } from 'framer-motion'
import type { Variants } from 'framer-motion'
import { ArrowRight, ChevronDown, Sparkles, Star } from 'lucide-react'

import GradientText from '@/components/shared/GradientText'

const container: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.15 } },
}

const child: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] } },
}

const MarketingHero = () => (
  <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[var(--color-primary-900)] via-[var(--color-primary-800)] to-[var(--color-primary-900)]">
    {/* Animated orbs */}
    <motion.div
      className="pointer-events-none absolute left-[10%] top-[15%] h-72 w-72 rounded-full bg-[var(--color-primary-500)]/20 blur-3xl"
      animate={{ y: [0, -20, 0] }}
      transition={{ duration: 6, repeat: Infinity }}
    />
    <motion.div
      className="pointer-events-none absolute right-[15%] top-[25%] h-56 w-56 rounded-full bg-[var(--color-accent-500)]/15 blur-3xl"
      animate={{ y: [0, 20, 0] }}
      transition={{ duration: 8, repeat: Infinity, delay: 1 }}
    />
    <motion.div
      className="pointer-events-none absolute bottom-[20%] left-[40%] h-64 w-64 rounded-full bg-[var(--color-primary-700)]/20 blur-3xl"
      animate={{ x: [0, 15, 0] }}
      transition={{ duration: 7, repeat: Infinity, delay: 2 }}
    />

    {/* Dot grid overlay */}
    <div
      className="pointer-events-none absolute inset-0 opacity-10"
      style={{
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.3) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    />

    {/* Floating cards */}
    <motion.div
      className="absolute right-[8%] top-[18%] z-10 hidden rounded-2xl border border-white/10 bg-white/95 px-5 py-3 shadow-xl backdrop-blur-sm lg:block"
      animate={{ y: [0, -15, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
    >
      <p className="text-sm font-semibold text-[var(--color-primary-900)]">IELTS 7.5 Achieved 🎉</p>
      <p className="text-xs text-[var(--color-neutral-500)]">Just now</p>
    </motion.div>

    <motion.div
      className="absolute bottom-[22%] left-[6%] z-10 hidden rounded-2xl border border-white/10 bg-white/95 px-5 py-3 shadow-xl backdrop-blur-sm lg:block"
      animate={{ y: [0, 12, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
    >
      <p className="text-sm font-semibold text-[var(--color-primary-900)]">
        Next live session in 2h 🟢
      </p>
      <p className="text-xs text-[var(--color-neutral-500)]">Business English</p>
    </motion.div>

    {/* Main content */}
    <motion.div
      className="relative z-20 mx-auto max-w-5xl px-4 py-32 text-center"
      variants={container}
      initial="hidden"
      animate="visible"
    >
      {/* Pill badge */}
      <motion.div variants={child}>
        <span className="mb-8 inline-flex items-center gap-2 rounded-full border border-[var(--color-primary-400)]/30 bg-white/10 px-5 py-2 text-sm text-[var(--color-primary-100)] backdrop-blur-sm">
          <Sparkles className="h-4 w-4 text-[var(--color-accent-400)]" />
          🇬🇧 Trusted by 10,000+ learners worldwide
        </span>
      </motion.div>

      {/* Headline */}
      <motion.h1 className="text-display mx-auto mt-6 max-w-4xl text-white" variants={child}>
        Master English.
        <br />
        <GradientText>Open Doors.</GradientText>
      </motion.h1>

      {/* Subheadline */}
      <motion.p className="body-text-lg mx-auto mt-6 max-w-2xl text-white/70" variants={child}>
        From IELTS preparation to corporate training — personalised courses designed to unlock
        your potential and accelerate your career.
      </motion.p>

      {/* CTAs */}
      <motion.div
        className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
        variants={child}
      >
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/assessment"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--color-accent-500)] px-8 py-4 body-text-md font-semibold text-[var(--color-primary-900)] shadow-[var(--shadow-brand)] transition-all hover:bg-[var(--color-accent-400)]"
          >
            Start Free Assessment
            <ArrowRight className="h-4 w-4" />
          </Link>
        </motion.div>
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}>
          <Link
            href="/programmes"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 body-text-md font-medium text-white transition-all hover:bg-white/10"
          >
            Explore Courses
          </Link>
        </motion.div>
      </motion.div>

      {/* Social proof */}
      <motion.div
        className="mt-10 flex flex-wrap items-center justify-center gap-6 body-text-sm text-white/60"
        variants={child}
      >
        <span className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className="h-4 w-4 fill-[var(--color-accent-400)] text-[var(--color-accent-400)]"
            />
          ))}
          <span className="ml-1">4.9/5</span>
        </span>
        <span>·</span>
        <span>94% pass rate</span>
        <span>·</span>
        <span>50+ countries</span>
      </motion.div>
    </motion.div>

    {/* Scroll indicator */}
    <motion.div
      className="absolute bottom-8 left-1/2 z-20 -translate-x-1/2"
      animate={{ y: [0, 8, 0] }}
      transition={{ duration: 1.5, repeat: Infinity }}
    >
      <ChevronDown className="h-6 w-6 text-white/40" />
    </motion.div>
  </section>
)

export default MarketingHero
