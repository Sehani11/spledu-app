'use client'

import Link from 'next/link'

import { Facebook, Instagram, Linkedin, Twitter } from 'lucide-react'

import { AppVersion } from '@/components/shared/AppVersion'

const footerLinks = [
  { href: '/', label: 'Home' },
  { href: '/programmes', label: 'Courses' },
  { href: '/assessment', label: 'Assessment' },
  { href: '/library', label: 'Library' },
  { href: '/corporate-training', label: 'Corporate' },
  { href: '/login', label: 'Login' },
]

const socialLinks = [
  { icon: Linkedin, href: '#', label: 'LinkedIn' },
  { icon: Twitter, href: '#', label: 'Twitter' },
  { icon: Facebook, href: '#', label: 'Facebook' },
  { icon: Instagram, href: '#', label: 'Instagram' },
]

const MarketingFooter = () => (
  <footer className="bg-[var(--color-neutral-900)] py-16">
    <div className="mx-auto max-w-7xl px-4 lg:px-8">
      {/* Logo & tagline */}
      <div className="text-center">
        <h3 className="heading-5 text-white">SPL Education & Training</h3>
        <p className="body-text-sm mt-2 text-white/50">
          Empowering global learners through world-class English language education
        </p>
      </div>

      {/* Links */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
        {footerLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="body-text-sm text-white/60 transition-colors hover:text-white"
          >
            {link.label}
          </Link>
        ))}
      </div>

      {/* Social icons */}
      <div className="mt-8 flex items-center justify-center gap-4">
        {socialLinks.map((social) => (
          <a
            key={social.label}
            href={social.href}
            aria-label={social.label}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/50 transition-all hover:border-white/30 hover:text-white"
          >
            <social.icon className="h-4 w-4" />
          </a>
        ))}
      </div>

      {/* Copyright */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4 border-t border-white/10 pt-8 text-xs text-white/40">
        <span>© 2025 SPL Education & Training Limited</span>
        <span>·</span>
        <Link href="#" className="hover:text-white/60">
          Privacy
        </Link>
        <span>·</span>
        <Link href="#" className="hover:text-white/60">
          Terms
        </Link>
        <span>·</span>
        <AppVersion className="text-white/30" />
      </div>
    </div>
  </footer>
)

export default MarketingFooter
