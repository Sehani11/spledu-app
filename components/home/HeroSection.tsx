'use client'

import Image from 'next/image'
import Link from 'next/link'

import { ArrowRight, Award, Globe, Play, Sparkles, Users } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { useInView } from '@/hooks/useInView'

import { cn } from '@/lib/utils'

export const HeroSection = () => {
  const [heroRef, heroInView] = useInView()

  return (
    <section ref={heroRef} className="relative overflow-hidden">
      {/* Background image with overlay */}
      <div className="absolute inset-0">
        <Image src="/images/hero-bg.jpg" alt="" fill className="object-cover" priority />
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/90 via-indigo-950/80 to-indigo-900/90" />
      </div>

      {/* Animated floating orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-float absolute left-[10%] top-[20%] h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="animate-float-delayed absolute right-[15%] top-[30%] h-48 w-48 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="animate-float-slow absolute bottom-[10%] left-[40%] h-56 w-56 rounded-full bg-indigo-400/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-24 pt-20 lg:px-8 lg:pb-32 lg:pt-28">
        <div className="flex flex-col items-center text-center">
          {/* Pill badge */}
          <div
            className={cn(
              'animate-fade-up mb-8 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-2 text-sm text-indigo-100 backdrop-blur-sm',
              heroInView && 'in-view',
            )}
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            <span className="text-body-sm">Trusted by 10,000+ learners across 50+ countries</span>
          </div>

          {/* Headline */}
          <h1
            className={cn(
              'animate-fade-up stagger-1 max-w-4xl heading-4 lg:heading-1 tracking-tight text-white text-balance',
              heroInView && 'in-view',
            )}
          >
            Learn.Prepare.Succeed.{' '}
            <span className="animate-gradient bg-gradient-to-r from-amber-300 via-amber-200 to-amber-400 bg-clip-text text-transparent">
              Open Doors.
            </span>
          </h1>

          {/* Subtitle */}
          <p
            className={cn(
              'animate-fade-up stagger-2 mt-6 max-w-2xl text-lg text-indigo-100/80 leading-relaxed text-pretty lg:text-xl',
              heroInView && 'in-view',
            )}
          >
            Accredited English courses designed for global learners. From IELTS preparation to
            corporate communication, achieve your goals with expert guidance.
          </p>

          {/* CTA buttons */}
          <div
            className={cn(
              'animate-fade-up stagger-3 mt-10 flex flex-col gap-4 sm:flex-row',
              heroInView && 'in-view',
            )}
          >
            <div className="relative">
              <span className="animate-pulse-ring absolute inset-0 rounded-lg bg-amber-400/30" />
              <Button
                size="lg"
                asChild
                className="relative gap-2 bg-amber-500 text-indigo-950 font-semibold shadow-lg shadow-amber-500/25 hover:bg-amber-400 hover:shadow-amber-400/30"
              >
                <Link href="/assessment">
                  Start Free Assessment
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="border-white/20 bg-white/5 text-white backdrop-blur-sm hover:bg-white/10 hover:text-white"
            >
              <Link href="/programmes" className="gap-2">
                <Play className="h-4 w-4" />
                Browse Courses
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Stats bar */}
      <div className="relative border-t border-white/10 bg-white/5 backdrop-blur-md">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-0 divide-x divide-white/10 sm:grid-cols-4">
          {[
            { value: '50+', label: 'Expert Courses', icon: Globe },
            { value: '10K+', label: 'Global Students', icon: Users },
            { value: '98%', label: 'Satisfaction Rate', icon: Award },
            { value: '4.9', label: 'Average Rating', icon: Sparkles },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cn(
                'animate-fade-up flex flex-col items-center gap-1 py-6 text-center',
                heroInView && 'in-view',
              )}
            >
              <stat.icon className="mb-1 h-4 w-4 text-amber-400" />
              <span className="text-2xl font-bold text-white lg:text-3xl">{stat.value}</span>
              <span className="text-xs text-indigo-200/70">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
