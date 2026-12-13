import type { Metadata } from 'next'

import { RecaptchaProvider } from '@/providers/RecaptchaProvider'
import { Clock, Mail, MessageCircle, Phone } from 'lucide-react'

import { ContactForm } from '@/components/contact/ContactForm'
import { PageHeader } from '@/components/shared/PageHeader'

import { getContactDetails } from '@/lib/utils/contact'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Get in touch with SPL Education & Training. Ask about our courses, assessments, sessions, or anything else. We aim to respond within 24–48 hours.',
  alternates: {
    canonical: `${siteUrl}/contact`,
  },
  openGraph: {
    title: 'Contact Us',
    description:
      'Get in touch with SPL Education & Training. We aim to respond within 24–48 hours.',
    type: 'website',
  },
}

const ContactPage = () => {
  const contact = getContactDetails()
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 lg:py-12">
      <PageHeader
        title="Contact Us"
        description="Have a question about our courses, assessments, or sessions? We'd love to hear from you."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Contact Us' }]}
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecaptchaProvider>
            <ContactForm />
          </RecaptchaProvider>
        </div>

        <div className="space-y-6">
          <div className="flex items-start gap-3">
            <Mail className="text-primary mt-1 h-5 w-5 shrink-0" />
            <div>
              <h3 className="font-semibold">Email Us</h3>
              <a href={contact.mailto} className="text-muted-foreground text-sm hover:underline">
                {contact.email}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="text-primary mt-1 h-5 w-5 shrink-0" />
            <div>
              <h3 className="font-semibold">Hotline</h3>
              <a href={contact.telLink} className="text-muted-foreground text-sm hover:underline">
                {contact.formattedPhone}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MessageCircle className="text-primary mt-1 h-5 w-5 shrink-0" />
            <div>
              <h3 className="font-semibold">WhatsApp</h3>
              <a
                href={contact.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground text-sm hover:underline"
              >
                Chat with us on WhatsApp
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="text-primary mt-1 h-5 w-5 shrink-0" />
            <div>
              <h3 className="font-semibold">Response Time</h3>
              <p className="text-muted-foreground text-sm">We aim to respond within 24–48 hours.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ContactPage
