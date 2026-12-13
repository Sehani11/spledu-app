import { EMAIL_TEMPLATES, type EmailTemplateMetadata } from "@/lib/constants/email-templates";
import { escapeHtml, baseEmailLayout } from "@/lib/email-layout";

const siteUrl = "https://spleducation.com";

const SAMPLE_PREVIEWS: Record<string, () => string> = {
  verification: () => {
    const safeLink = escapeHtml(`${siteUrl}/verify?token=sample-verification-token`);
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Verify your email address
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Thank you for registering with SPL Education &amp; Training. Please click the button below to verify your email address and activate your account.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${safeLink}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Verify Email
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      This link expires in 24 hours. If you didn&rsquo;t create an account, you can safely ignore this email.
    </p>`);
  },

  welcome: () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Welcome to SPL Education &amp; Training!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Your email has been verified and your account is now active. We&rsquo;re excited to have you on board!
    </p>
    <p style="margin: 0 0 8px; color: #374151; font-size: 16px; font-weight: 600;">
      Here&rsquo;s what you can do next:
    </p>
    <ul style="margin: 0 0 24px; padding-left: 20px; color: #374151; font-size: 15px; line-height: 1.8;">
      <li>Browse available programmes and find the right fit</li>
      <li>Take the AI-powered assessment to discover your level</li>
      <li>Book your first tutoring session</li>
    </ul>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/login" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Sign In to Get Started
          </a>
        </td>
      </tr>
    </table>`);
  },

  "payment-submitted-admin": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      New Payment Proof Submitted
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A new payment proof has been submitted and is ready for your review.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 110px;">Learner:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">Amara Okafor</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">IELTS Academic Intensive</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">&pound;250.00</td>
      </tr>
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/admin/payments" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Review Payment
          </a>
        </td>
      </tr>
    </table>`);
  },

  "payment-approved": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Payment Approved!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Great news, Amara! Your payment has been approved.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 110px;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">IELTS Academic Intensive</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">&pound;250.00</td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      You can now proceed to book your sessions. We&rsquo;re looking forward to helping you achieve your goals!
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/dashboard" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Go to Dashboard
          </a>
        </td>
      </tr>
    </table>`);
  },

  "payment-rejected": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Payment Update
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      No worries &mdash; here&rsquo;s what happened and what to do next.
    </p>
    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 4px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">Receipt image is unclear, please re-upload a clearer photo of the bank transfer receipt.</p>
    </div>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/payments" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Re-upload Receipt
          </a>
        </td>
      </tr>
    </table>`);
  },

  "session-requested-admin": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      New Session Request
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A learner has submitted a new session request and is waiting for your review.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px;">Learner:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">Amara Okafor</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">1-on-1</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Preferred Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">20 March 2026</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Preferred Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">14:00</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Notes:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">I need help with IELTS Writing Task 2 structure.</td>
      </tr>
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/admin/sessions" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Review Session Request
          </a>
        </td>
      </tr>
    </table>`);
  },

  "session-approved": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Your Session Has Been Confirmed!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Great news, Amara! Your session request has been approved and confirmed.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">1-on-1</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">20 March 2026</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">14:00</td>
      </tr>
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #059669; border-radius: 6px;">
          <a href="https://zoom.us/j/sample-meeting-id" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Join Session
          </a>
        </td>
      </tr>
    </table>`);
  },

  "session-rejected": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Session Update
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      No worries &mdash; we weren&rsquo;t able to confirm your session request for 20 March 2026 at 14:00. Here&rsquo;s why:
    </p>
    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 4px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">The requested time slot is already booked. Please try another date or time.</p>
    </div>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/sessions/request" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Request Another Session
          </a>
        </td>
      </tr>
    </table>`);
  },

  "session-reminder-24h": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Session Reminder &mdash; Tomorrow
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Just a friendly reminder that your 1-on-1 session is coming up tomorrow.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">20 March 2026</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">14:00</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">1-on-1</td>
      </tr>
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/my-sessions" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            View Session Details
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      You&rsquo;ll receive another reminder 1 hour before your session.
    </p>`);
  },

  "session-reminder-1h": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Your Session Starts Soon!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      It&rsquo;s almost time! Your 1-on-1 session starts in just 1 hour.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">20 March 2026</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">14:00</td>
      </tr>
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #059669; border-radius: 6px;">
          <a href="https://zoom.us/j/sample-meeting-id" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Join Now
          </a>
        </td>
      </tr>
    </table>`);
  },

  "refund-issued": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Refund Processed
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A refund has been issued for your payment. Please see the details below.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 130px; vertical-align: top;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">IELTS Academic Intensive</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Refund Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px; font-weight: 600;">GBP 250.00</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Reason:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">Learner requested cancellation before sessions began.</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Sessions:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">All booked sessions have been cancelled.</td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #374151; font-size: 15px; line-height: 1.6;">
      Please allow a few business days for the refund to appear in your account, depending on your bank or payment provider.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/dashboard" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Go to Dashboard
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you have any questions about this refund, please contact us via our contact form.
    </p>`);
  },

  "contact-admin": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      New Contact Form Inquiry
    </h2>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 80px;">From:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">Amara Okafor &lt;amara@example.com&gt;</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600;">Subject:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">Question about IELTS preparation programmes</td>
      </tr>
    </table>
    <div style="background-color: #f8f9fa; border-radius: 6px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">Hello, I would like to know more about your IELTS Academic Intensive programme. Do you offer any group discounts?</p>
    </div>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      Reply directly to amara@example.com to respond to this inquiry.
    </p>`);
  },

  "contact-confirmation": () => {
    return baseEmailLayout(`
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      We&rsquo;ve received your message
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi Amara,
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Thank you for reaching out to SPL Education &amp; Training. We&rsquo;ve received your inquiry regarding <strong>&ldquo;Question about IELTS preparation programmes&rdquo;</strong> and our team will get back to you within 24&ndash;48 hours.
    </p>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you didn&rsquo;t submit this inquiry, you can safely ignore this email.
    </p>`);
  },
};

export function listEmailTemplates(): EmailTemplateMetadata[] {
  return EMAIL_TEMPLATES;
}

export function getTemplatePreviewHtml(templateKey: string): string | null {
  const previewFn = SAMPLE_PREVIEWS[templateKey];
  if (!previewFn) return null;
  return previewFn();
}
