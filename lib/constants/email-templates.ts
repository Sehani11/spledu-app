export interface EmailTemplateMetadata {
  key: string
  name: string
  description: string
  subject: string
  category: 'authentication' | 'payment' | 'session' | 'contact' | 'general'
}

export const EMAIL_TEMPLATES: EmailTemplateMetadata[] = [
  {
    key: 'verification',
    name: 'Email Verification',
    description: 'Sent when a new user registers with email/password to verify their email address.',
    subject: 'Verify your email - SPL Education & Training',
    category: 'authentication',
  },
  {
    key: 'welcome',
    name: 'Welcome Email',
    description: 'Sent after a user successfully verifies their email address.',
    subject: 'Welcome to SPL Education & Training!',
    category: 'authentication',
  },
  {
    key: 'payment-submitted-admin',
    name: 'Payment Submitted (Admin)',
    description: 'Sent to admin when a learner submits a new payment proof for review.',
    subject: 'New Payment Proof Submitted — SPL Education & Training',
    category: 'payment',
  },
  {
    key: 'payment-approved',
    name: 'Payment Approved',
    description: 'Sent to a learner when their payment proof is approved by admin.',
    subject: 'Payment Approved — SPL Education & Training',
    category: 'payment',
  },
  {
    key: 'payment-rejected',
    name: 'Payment Rejected',
    description: 'Sent to a learner when their payment proof is rejected with a reason.',
    subject: 'Payment Update — SPL Education & Training',
    category: 'payment',
  },
  {
    key: 'session-requested-admin',
    name: 'Session Requested (Admin)',
    description: 'Sent to admin when a learner submits a new session request.',
    subject: 'New Session Request — SPL Education & Training',
    category: 'session',
  },
  {
    key: 'session-approved',
    name: 'Session Approved',
    description: 'Sent to a learner when their session request is approved with a video link.',
    subject: 'Session Confirmed — SPL Education & Training',
    category: 'session',
  },
  {
    key: 'session-rejected',
    name: 'Session Rejected',
    description: 'Sent to a learner when their session request is rejected with a reason.',
    subject: 'Session Update — SPL Education & Training',
    category: 'session',
  },
  {
    key: 'session-reminder-24h',
    name: 'Session Reminder (24h)',
    description: 'Sent to learner and tutor 24 hours before a scheduled session.',
    subject: 'Session Reminder — Tomorrow | SPL Education & Training',
    category: 'session',
  },
  {
    key: 'session-reminder-1h',
    name: 'Session Reminder (1h)',
    description: 'Sent to learner and tutor 1 hour before a scheduled session.',
    subject: 'Your Session Starts in 1 Hour | SPL Education & Training',
    category: 'session',
  },
  {
    key: 'refund-issued',
    name: 'Refund Processed',
    description: 'Sent to a learner when a refund has been issued for their payment.',
    subject: 'Refund Processed — SPL Education & Training',
    category: 'payment',
  },
  {
    key: 'contact-admin',
    name: 'Contact Form (Admin)',
    description: 'Sent to admin when a visitor submits the contact form.',
    subject: 'New Contact Form Inquiry: [Subject]',
    category: 'contact',
  },
  {
    key: 'contact-confirmation',
    name: 'Contact Form Confirmation',
    description: 'Sent to the visitor confirming their contact form submission.',
    subject: "We've received your message - SPL Education & Training",
    category: 'contact',
  },
]
