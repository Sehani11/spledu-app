'use client'

import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, Calendar, PersonStanding, Users } from 'lucide-react'

import heroBg from '@/public/images/hero/hero-bg.png'
import Logo from '@/components/shared/Logo'

export const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-2">
      {/* Left branding panel — hidden on mobile */}
      <div className="hidden lg:flex flex-col justify-between relative overflow-hidden px-12 py-12 text-white">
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

        <Link href="/" className="relative z-10">
          <Logo classes="h-16 brightness-0 invert" />
        </Link>

        <div className="relative z-10 space-y-8">
          <div className="space-y-4">
            <h1 className="text-5xl font-bold leading-tight tracking-tight">
              Start your learning journey with SPLET
            </h1>
            <p className="text-xl text-primary-foreground leading-relaxed max-w-xl">
              Join our wide array of courses to prepare for your upcoming tests. We'll guide you through.
            </p>
          </div>

          <ul className="space-y-4">
            {[
              { icon: Users, text: '1 on 1 and group sessions' },
              { icon: PersonStanding, text: 'Personalised approach' },
              { icon: Calendar, text: 'Flexible scheduling to fit your lifestyle' },
              { icon: BookOpen, text: 'PAYG sessions or course packages' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <Icon className="h-4 w-4 text-accent" />
                </span>
                <span className="text-primary-foreground">{text}</span>
              </li>
            ))}
          </ul>

          {/* Stats row */}
          <div className="flex gap-8 border-t border-white pt-6">
            {[
              { value: '100%', label: 'Online & Flexible' },
              { value: 'Dynamic', label: '1-on-1 & Group Sessions' },
              { value: '50+', label: 'Expert Courses' },
            ].map(({ value, label }) => (
              <div key={label}>
                <p className="text-2xl font-bold text-accent">{value}</p>
                <p className="text-white mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-white">
          © {new Date().getFullYear()} SPL Education & Training. All rights reserved.
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Logo visible only on mobile */}
          <div className="mb-6 flex justify-center lg:hidden">
            <Link href="/">
              <Logo classes="h-8" />
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
