'use client'

import Image from 'next/image'
import Link from 'next/link'

import heroBg from '@/public/images/hero/hero-bg.png'
import { ArrowRight, Award, Globe, Play, Sparkles, Users } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { useInView } from '@/hooks/useInView'

import { cn } from '@/lib/utils'

export const NewHeroSection = () => {
  const [heroRef, heroInView] = useInView()

  return (
    <section ref={heroRef} className="relative overflow-hidden">
      {/* Background image with brand-aligned overlay */}
      <div className="absolute inset-0">
        <Image src={heroBg.src} alt="" fill className="object-cover" priority />
        <div className="absolute inset-0 bg-linear-to-b from-[#002e2e]/92 via-[#004D4D]/85 to-[#003a3a]/92" />
      </div>

      {/* Animated floating orbs — teal + gold brand palette */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="animate-float absolute left-[10%] top-[20%] h-64 w-64 rounded-full bg-[#1E73BE]/15 blur-3xl" />
        <div className="animate-float-delayed absolute right-[15%] top-[30%] h-48 w-48 rounded-full bg-[#F4B400]/12 blur-3xl" />
        <div className="animate-float-slow absolute bottom-[10%] left-[40%] h-56 w-56 rounded-full bg-[#004D4D]/20 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-24 pt-20 lg:px-8 lg:pb-32 lg:pt-28">
        <div className="flex flex-col items-center text-center">
          {/* Pill badge */}
          <div
            className={cn(
              'animate-fade-up mb-8 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 py-2 text-sm text-teal-100 backdrop-blur-sm',
              heroInView && 'in-view',
            )}
          >
            <Sparkles className="h-4 w-4 text-[#F4B400]" />
            <span>Your journey to success starts here</span>
          </div>

          {/* Headline */}
          <h1
            className={cn(
              'animate-fade-up flex flex-col stagger-1 heading-3 font-bold tracking-tight text-white sm:heading-3 lg:heading-1',
              heroInView && 'in-view',
            )}
          >
            <span className="heading-3 lg:heading-2">Expert Test Preparation</span>
            <span className="heading-3 lg:heading-4">at</span>
            <span className="heading-4 lg:heading-3 animate-gradient bg-linear-to-r from-[#F4B400] via-[#ffd54f] to-[#F4B400] bg-clip-text text-transparent">
              SPL Education & Training
            </span>
          </h1>

          {/* Subtitle */}
          <p
            className={cn(
              'animate-fade-up stagger-2 mt-6 max-w-2xl text-xl text-teal-100 leading-relaxed text-pretty lg:text-xl',
              heroInView && 'in-view',
            )}
          >
            From English exams to career communication and UK test preparation, we help you succeed
            in every step of your journey. Our expert-led courses are designed for global learners.
          </p>

          {/* CTA buttons */}
          <div
            className={cn(
              'animate-fade-up stagger-3 mt-10 flex flex-col gap-4 sm:flex-row',
              heroInView && 'in-view',
            )}
          >
            {/* Primary CTA — Soft Gold, same pulse-ring pattern */}
            <div className="relative">
              <span className="animate-pulse-ring absolute inset-0 rounded-lg bg-[#F4B400]/30" />
              <Button
                size="lg"
                asChild
                className="relative gap-2 bg-[#F4B400] text-[#002e2e] font-semibold shadow-lg shadow-[#F4B400]/25 hover:bg-[#ffd54f] hover:shadow-[#F4B400]/35"
                style={{ color: '#002e2e' }}
              >
                <Link href="/assessment">
                  Start Free Assessment
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            {/* Secondary CTA — Royal Blue tint on hover */}
            <Button
              size="lg"
              variant="outline"
              asChild
              className="border-white/20 bg-white/5 text-white backdrop-blur-sm hover:bg-secondary/20 hover:border-secondary/40 hover:text-white"
            >
              <Link href="/programmes" className="gap-2">
                <Play className="h-4 w-4" />
                Explore Courses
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
            { value: '100%', label: 'Online & Flexible', icon: Users },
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
              <stat.icon className="mb-1 h-4 w-4 text-[#F4B400]" />
              <span className="text-2xl font-bold text-white lg:text-3xl">{stat.value}</span>
              <span className="text-xs text-teal-200">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
