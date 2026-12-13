import Link from 'next/link'

import { Separator } from '@/components/ui/separator'

import { AppVersion } from '../shared/AppVersion'
import Logo from '../shared/Logo'

const footerLinks = {
  programmes: [
    { href: '/programmes', label: 'All Courses' },
    { href: '/programmes?category=IELTS', label: 'IELTS' },
    { href: '/programmes?category=PTE', label: 'PTE' },
  ],
  resources: [
    //TODO: Add or remove later
    // { href: '/library', label: 'Digital Library' },
    { href: '/assessment', label: 'Free Assessment' },
    { href: '/academic-support', label: 'Academic Support' },
    { href: '/corporate-training', label: 'Corporate Training' },
  ],
  support: [
    { href: '/contact', label: 'Contact' },
    { href: '/terms', label: 'Terms & Conditions' },
    { href: '/policies', label: 'Policies' },
    { href: '/faq', label: 'FAQ' },
  ],
}

export const Footer = () => {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-start flex-col gap-2">
              <Logo classes="h-6 lg:h-8" />
              <span className="body-text-lg tracking-tight text-foreground">
                SPL Education & Training
              </span>
            </Link>
            <p className="mt-4 body-text-sm text-muted-foreground leading-relaxed">
              Empowering global learners with English education. From English exams to career
              communication and UK test preparation, we help you succeed in every step of your
              journey.
            </p>
          </div>
          <div>
            <h3 className="body-text-sm font-semibold text-foreground">Courses</h3>
            <ul className="mt-4 flex flex-col gap-2">
              {footerLinks.programmes.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="body-text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="body-text-sm font-semibold text-foreground">Resources</h3>
            <ul className="mt-4 flex flex-col gap-2">
              {footerLinks.resources.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="body-text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="body-text-sm font-semibold text-foreground">Support</h3>
            <ul className="mt-4 flex flex-col gap-2">
              {footerLinks.support.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="body-text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Separator className="my-8" />
        <div className="flex items-baseline justify-center gap-2">
          <p className="body-text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} SPL Education & Training. All rights reserved.
          </p>
          <AppVersion />
        </div>
      </div>
    </footer>
  )
}
