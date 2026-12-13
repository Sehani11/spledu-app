import Mailgun from "mailgun.js";
import FormData from "form-data";

import { escapeHtml, baseEmailLayout } from "@/lib/email-layout";
import { getSystemTimezone } from "@/lib/utils/tz";
import { withEmailLog } from "@/lib/email-logger";

function getMailgunClient() {
  const mailgun = new Mailgun(FormData);
  return mailgun.client({
    username: "api",
    key: process.env.MAILGUN_API_KEY!,
    url: process.env.MAILGUN_URL || "https://api.mailgun.net",
  });
}

function getFromEmail(): string {
  return process.env.MAILGUN_FROM_EMAIL || "SPL Education & Training <noreply@spleducation.com>";
}

function getDomain(): string {
  return process.env.MAILGUN_DOMAIN!;
}

/** Returns a small HTML note acknowledging which timezone all session times use. */
function tzNote(): string {
  const tz = getSystemTimezone();
  return `<p style="margin: 16px 0 0; color: #9ca3af; font-size: 12px;">
    All session times are shown in <strong>${escapeHtml(tz)}</strong>.
  </p>`;
}

export async function sendVerificationEmail(
  to: string,
  verificationLink: string
): Promise<void> {
  const mg = getMailgunClient();
  const safeLink = escapeHtml(verificationLink);
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Verify your email address
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Thank you for registering with SPL Education & Training. Please click the button below to verify your email address and activate your account.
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
    <p style="margin: 0 0 16px; color: #6b7280; font-size: 14px; line-height: 1.5;">
      If the button doesn&rsquo;t work, copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 24px; color: #1a365d; font-size: 14px; word-break: break-all;">
      ${safeLink}
    </p>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      This link expires in 24 hours. If you didn&rsquo;t create an account, you can safely ignore this email.
    </p>`;

  await withEmailLog(
    {
      templateName: "verification",
      fromEmail: getFromEmail(),
      toEmails: [to],
      subject: "Verify your email - SPL Education & Training",
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [to],
      subject: "Verify your email - SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendContactNotificationToAdmin(data: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const mg = getMailgunClient();
  const adminEmail =
    process.env.ADMIN_CONTACT_EMAIL || "admin@spleducation.com";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      New Contact Form Inquiry
    </h2>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 80px; vertical-align: top;">From:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(data.name)} &lt;${escapeHtml(data.email)}&gt;</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Subject:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(data.subject)}</td>
      </tr>
    </table>
    <div style="background-color: #f8f9fa; border-radius: 6px; padding: 20px; margin-bottom: 24px;">
      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(data.message)}</p>
    </div>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      Reply directly to ${escapeHtml(data.email)} to respond to this inquiry.
    </p>`;

  await withEmailLog(
    {
      templateName: "contact_admin_notification",
      fromEmail: getFromEmail(),
      toEmails: [adminEmail],
      subject: `New Contact Form Inquiry: ${escapeHtml(data.subject)}`,
      metadata: { replyTo: data.email, senderName: data.name },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [adminEmail],
      subject: `New Contact Form Inquiry: ${escapeHtml(data.subject)}`,
      html: baseEmailLayout(content),
      "h:Reply-To": data.email,
    }),
  );
}

export async function sendContactConfirmationToVisitor(data: {
  name: string;
  email: string;
  subject: string;
}): Promise<void> {
  const mg = getMailgunClient();
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      We&rsquo;ve received your message
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(data.name)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Thank you for reaching out to SPL Education & Training. We&rsquo;ve received your inquiry regarding <strong>&ldquo;${escapeHtml(data.subject)}&rdquo;</strong> and our team will get back to you within 24&ndash;48 hours.
    </p>
    <p style="margin: 0 0 24px; color: #374151; font-size: 16px; line-height: 1.6;">
      In the meantime, you might find answers to common questions on our <a href="${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/faq" style="color: #1a365d; text-decoration: underline;">FAQ page</a>.
    </p>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you didn&rsquo;t submit this inquiry, you can safely ignore this email.
    </p>`;

  await withEmailLog(
    {
      templateName: "contact_visitor_confirmation",
      fromEmail: getFromEmail(),
      toEmails: [data.email],
      subject: "We've received your message - SPL Education & Training",
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [data.email],
      subject: "We've received your message - SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendPaymentSubmittedAdminEmail(
  learnerName: string,
  programmeName: string,
  amount: number
): Promise<void> {
  const mg = getMailgunClient();
  const adminEmail = process.env.ADMIN_CONTACT_EMAIL!;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      New Payment Proof Submitted
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A new payment proof has been submitted and is ready for your review.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 110px; vertical-align: top;">Learner:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(learnerName)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(programmeName)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">&pound;${amount.toFixed(2)}</td>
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
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      Please review the payment proof in the admin dashboard and approve or reject it.
    </p>`;

  await withEmailLog(
    {
      templateName: "payment_submitted_admin",
      fromEmail: getFromEmail(),
      toEmails: [adminEmail],
      subject: "New Payment Proof Submitted \u2014 SPL Education & Training",
      metadata: { learnerName, programmeName, amount },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [adminEmail],
      subject: "New Payment Proof Submitted \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendPaymentApprovedEmail(
  learnerEmail: string,
  learnerName: string,
  programmeName: string,
  amount: number
): Promise<void> {
  const mg = getMailgunClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Payment Approved!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Great news, ${escapeHtml(learnerName)}! Your payment has been approved.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 110px; vertical-align: top;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(programmeName)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">&pound;${amount.toFixed(2)}</td>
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
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you have any questions, feel free to reach out via our contact form.
    </p>`;

  await withEmailLog(
    {
      templateName: "payment_approved",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Payment Approved \u2014 SPL Education & Training",
      metadata: { learnerName, programmeName, amount },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Payment Approved \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendPaymentRejectedEmail(
  learnerEmail: string,
  learnerName: string,
  programmeName: string,
  amount: number,
  rejectionReason: string
): Promise<void> {
  const mg = getMailgunClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Payment Update
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(learnerName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      No worries &mdash; here&rsquo;s what happened and what to do next.
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      We weren&rsquo;t able to verify your payment proof for the following reason:
    </p>
    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 4px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(rejectionReason)}</p>
    </div>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 110px; vertical-align: top;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(programmeName)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">&pound;${amount.toFixed(2)}</td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Simply re-upload a clear copy of your bank transfer receipt and we&rsquo;ll review it again promptly.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/payments" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Re-upload Receipt
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you believe this was a mistake or need help, please contact us via our contact form.
    </p>`;

  await withEmailLog(
    {
      templateName: "payment_rejected",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Payment Update \u2014 SPL Education & Training",
      metadata: { learnerName, programmeName, amount, rejectionReason },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Payment Update \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendWelcomeEmail(
  to: string,
  fullName: string
): Promise<void> {
  const mg = getMailgunClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Welcome to SPL Education & Training!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(fullName)},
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
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 14px; line-height: 1.5;">
      If you have any questions, feel free to reach out to us via the contact form on our website.
    </p>`;

  await withEmailLog(
    {
      templateName: "welcome",
      fromEmail: getFromEmail(),
      toEmails: [to],
      subject: "Welcome to SPL Education & Training!",
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [to],
      subject: "Welcome to SPL Education & Training!",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionRequestedAdminEmail(
  learnerName: string,
  sessionType: string,
  preferredDate: string,
  preferredTime: string,
  notes: string | null
): Promise<void> {
  const mg = getMailgunClient();
  const adminEmail = process.env.ADMIN_CONTACT_EMAIL!;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      New Session Request
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A learner has submitted a new session request and is waiting for your review.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Learner:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(learnerName)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionType)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Preferred Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(preferredDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Preferred Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(preferredTime)}</td>
      </tr>
      ${
        notes
          ? `<tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Notes:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(notes)}</td>
      </tr>`
          : ""
      }
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/admin/sessions" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Review Session Request
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      Please review the request in the admin dashboard and approve or reject it.
    </p>`;

  await withEmailLog(
    {
      templateName: "session_requested_admin",
      fromEmail: getFromEmail(),
      toEmails: [adminEmail],
      subject: "New Session Request \u2014 SPL Education & Training",
      metadata: { learnerName, sessionType, preferredDate, preferredTime },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [adminEmail],
      subject: "New Session Request \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionApprovedEmail(
  learnerEmail: string,
  learnerName: string,
  sessionDate: string,
  sessionTime: string,
  sessionType: string,
  videoLink: string
): Promise<void> {
  const mg = getMailgunClient();
  const safeVideoLink = escapeHtml(videoLink);
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Your Session Has Been Confirmed!
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Great news, ${escapeHtml(learnerName)}! Your session request has been approved and confirmed.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionType)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionTime)}</td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Use the button below to join your session when it&rsquo;s time:
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #059669; border-radius: 6px;">
          <a href="${safeVideoLink}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Join Session
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #6b7280; font-size: 14px; line-height: 1.5;">
      If the button doesn&rsquo;t work, copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 24px; color: #1a365d; font-size: 14px; word-break: break-all;">
      ${safeVideoLink}
    </p>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      We&rsquo;re looking forward to your session. You&rsquo;ll receive a reminder before it starts.
    </p>
    ${tzNote()}`;

  await withEmailLog(
    {
      templateName: "session_approved",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Session Confirmed \u2014 SPL Education & Training",
      metadata: { learnerName, sessionDate, sessionTime, sessionType },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Session Confirmed \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendGroupSessionInviteEmail(
  participantEmail: string,
  sessionDate: string,
  sessionTime: string,
  videoLink: string,
  programmeName?: string | null
): Promise<void> {
  const mg = getMailgunClient();
  const safeVideoLink = escapeHtml(videoLink);
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      You&rsquo;ve Been Invited to a Group Session
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A group session has been confirmed${programmeName ? ` for <strong>${escapeHtml(programmeName)}</strong>` : ""} and you have been added as a participant.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionTime)}</td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Use the button below to join when the session starts:
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #7c3aed; border-radius: 6px;">
          <a href="${safeVideoLink}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Join Group Session
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #6b7280; font-size: 14px; line-height: 1.5;">
      If the button doesn&rsquo;t work, copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 24px; color: #1a365d; font-size: 14px; word-break: break-all;">
      ${safeVideoLink}
    </p>
    ${tzNote()}`;

  await withEmailLog(
    {
      templateName: "group_session_invite",
      fromEmail: getFromEmail(),
      toEmails: [participantEmail],
      subject: "Group Session Invite \u2014 SPL Education & Training",
      metadata: { sessionDate, sessionTime, programmeName: programmeName ?? null },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [participantEmail],
      subject: "Group Session Invite \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionReminder24hEmail(
  recipientEmail: string,
  recipientName: string,
  sessionDate: string,
  sessionTime: string,
  sessionType: string,
  videoLink: string,
  isLearner: boolean,
  learnerName?: string | null,
  learnerNotes?: string | null
): Promise<void> {
  const mg = getMailgunClient();
  const safeVideoLink = escapeHtml(videoLink);

  const greeting = isLearner
    ? `Just a friendly reminder that your ${escapeHtml(sessionType)} session is coming up tomorrow.`
    : `You have a ${escapeHtml(sessionType)} session scheduled for tomorrow${learnerName ? ` with ${escapeHtml(learnerName)}` : ""}.`;

  const notesSection =
    !isLearner && learnerNotes
      ? `<tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Learner Notes:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(learnerNotes)}</td>
      </tr>`
      : "";

  const learnerFooter = isLearner
    ? `<p style="margin: 0; color: #6b7280; font-size: 13px;">
        You&rsquo;ll receive another reminder 1 hour before your session.
      </p>`
    : "";

  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Session Reminder &mdash; Tomorrow
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(recipientName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      ${greeting}
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionTime)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionType)}</td>
      </tr>
      ${notesSection}
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${safeVideoLink}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            View Session Details
          </a>
        </td>
      </tr>
    </table>
    ${learnerFooter}
    ${tzNote()}`;

  await withEmailLog(
    {
      templateName: "session_reminder_24h",
      fromEmail: getFromEmail(),
      toEmails: [recipientEmail],
      subject: "Session Reminder \u2014 Tomorrow | SPL Education & Training",
      metadata: { recipientName, sessionDate, sessionTime, sessionType, isLearner },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [recipientEmail],
      subject: "Session Reminder \u2014 Tomorrow | SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionReminder1hEmail(
  recipientEmail: string,
  recipientName: string,
  sessionDate: string,
  sessionTime: string,
  sessionType: string,
  videoLink: string,
  isLearner: boolean,
  learnerName?: string | null,
  learnerNotes?: string | null
): Promise<void> {
  const mg = getMailgunClient();
  const safeVideoLink = escapeHtml(videoLink);

  const greeting = isLearner
    ? `It&rsquo;s almost time! Your ${escapeHtml(sessionType)} session starts in just 1 hour.`
    : `Your ${escapeHtml(sessionType)} session${learnerName ? ` with ${escapeHtml(learnerName)}` : ""} starts in 1 hour.`;

  const notesSection =
    !isLearner && learnerNotes
      ? `<tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Learner Notes:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(learnerNotes)}</td>
      </tr>`
      : "";

  const ctaLabel = isLearner ? "Join Now" : "Join Session";
  const subject = isLearner
    ? "Your Session Starts in 1 Hour | SPL Education & Training"
    : "Session Starting in 1 Hour | SPL Education & Training";

  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      ${isLearner ? "Your Session Starts Soon!" : "Session Starting Soon"}
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(recipientName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      ${greeting}
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionTime)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionType)}</td>
      </tr>
      ${notesSection}
    </table>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #059669; border-radius: 6px;">
          <a href="${safeVideoLink}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            ${ctaLabel}
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #6b7280; font-size: 14px; line-height: 1.5;">
      If the button doesn&rsquo;t work, copy and paste this link into your browser:
    </p>
    <p style="margin: 0 0 24px; color: #1a365d; font-size: 14px; word-break: break-all;">
      ${safeVideoLink}
    </p>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      We&rsquo;re looking forward to a great session!
    </p>
    ${tzNote()}`;

  await withEmailLog(
    {
      templateName: "session_reminder_1h",
      fromEmail: getFromEmail(),
      toEmails: [recipientEmail],
      subject,
      metadata: { recipientName, sessionDate, sessionTime, sessionType, isLearner },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [recipientEmail],
      subject,
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionRescheduledEmail(
  learnerEmail: string,
  learnerName: string,
  newSessionDate: string,
  newSessionTime: string,
  sessionType: string,
  videoLink: string
): Promise<void> {
  const mg = getMailgunClient();
  const safeVideoLink = escapeHtml(videoLink);
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Session Rescheduled
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(learnerName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Your session has been rescheduled to a new date and time. Here are the updated details:
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionType)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">New Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(newSessionDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">New Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(newSessionTime)}</td>
      </tr>
    </table>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Your meeting link remains the same. You&rsquo;ll also receive updated reminders before your session.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #059669; border-radius: 6px;">
          <a href="${safeVideoLink}" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Join Session
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you have any questions, feel free to reach out via our contact form.
    </p>
    ${tzNote()}`;

  await withEmailLog(
    {
      templateName: "session_rescheduled",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Session Rescheduled \u2014 SPL Education & Training",
      metadata: { learnerName, newSessionDate, newSessionTime, sessionType },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Session Rescheduled \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionCancelledEmail(
  learnerEmail: string,
  learnerName: string,
  sessionDate: string,
  sessionTime: string,
  sessionType: string,
  cancellationReason?: string
): Promise<void> {
  const mg = getMailgunClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const reasonSection = cancellationReason
    ? `<div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 4px; padding: 16px; margin-bottom: 24px;">
        <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(cancellationReason)}</p>
      </div>`
    : "";

  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Session Cancelled
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(learnerName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      We&rsquo;re sorry to let you know that your session has been cancelled.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 120px; vertical-align: top;">Session Type:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionType)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Date:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionDate)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Time:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(sessionTime)}</td>
      </tr>
    </table>
    ${reasonSection}
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      You can request a new session at any time.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/sessions/request" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Book Another Session
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you have any questions, feel free to reach out via our contact form. We apologise for any inconvenience.
    </p>
    ${tzNote()}`;

  await withEmailLog(
    {
      templateName: "session_cancelled",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Session Cancelled \u2014 SPL Education & Training",
      metadata: { learnerName, sessionDate, sessionTime, sessionType, cancellationReason: cancellationReason ?? null },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Session Cancelled \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendSessionRejectedEmail(
  learnerEmail: string,
  learnerName: string,
  sessionDate: string,
  sessionTime: string,
  rejectionReason: string
): Promise<void> {
  const mg = getMailgunClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Session Update
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(learnerName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      No worries &mdash; we weren&rsquo;t able to confirm your session request for ${escapeHtml(sessionDate)} at ${escapeHtml(sessionTime)}. Here&rsquo;s why:
    </p>
    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 4px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(rejectionReason)}</p>
    </div>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      You can easily submit a new request with a different date or time &mdash; we&rsquo;d love to help you find a slot that works!
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
      <tr>
        <td style="background-color: #1a365d; border-radius: 6px;">
          <a href="${siteUrl}/sessions/request" style="display: inline-block; padding: 14px 32px; color: #ffffff; font-family: 'Montserrat', Arial, sans-serif; font-size: 16px; font-weight: 600; text-decoration: none;">
            Request Another Session
          </a>
        </td>
      </tr>
    </table>
    <p style="margin: 0; color: #6b7280; font-size: 13px;">
      If you have any questions, feel free to reach out via our contact form. We&rsquo;re here to help!
    </p>`;

  await withEmailLog(
    {
      templateName: "session_rejected",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Session Update \u2014 SPL Education & Training",
      metadata: { learnerName, sessionDate, sessionTime, rejectionReason },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Session Update \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}

export async function sendRefundEmail(
  learnerEmail: string,
  learnerName: string,
  programmeName: string | null,
  amount: number,
  currency: string,
  reason: string,
  sessionsCancelled: boolean
): Promise<void> {
  const mg = getMailgunClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const displayAmount = `${currency} ${amount.toFixed(2)}`;
  const programmeRow = programmeName
    ? `<tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Programme:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(programmeName)}</td>
      </tr>`
    : "";

  const content = `
    <h2 style="margin: 0 0 20px; color: #1a365d; font-family: 'Montserrat', Arial, sans-serif; font-size: 20px;">
      Refund Processed
    </h2>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      Hi ${escapeHtml(learnerName)},
    </p>
    <p style="margin: 0 0 16px; color: #374151; font-size: 16px; line-height: 1.6;">
      A refund has been issued for your payment. Please see the details below.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="width: 100%; margin-bottom: 24px;">
      ${programmeRow}
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; width: 130px; vertical-align: top;">Refund Amount:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px; font-weight: 600;">${escapeHtml(displayAmount)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Reason:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">${escapeHtml(reason)}</td>
      </tr>
      ${sessionsCancelled ? `<tr>
        <td style="padding: 8px 0; color: #6b7280; font-size: 14px; font-weight: 600; vertical-align: top;">Sessions:</td>
        <td style="padding: 8px 0; color: #374151; font-size: 15px;">All booked sessions have been cancelled.</td>
      </tr>` : ""}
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
    </p>`;

  await withEmailLog(
    {
      templateName: "refund_processed",
      fromEmail: getFromEmail(),
      toEmails: [learnerEmail],
      subject: "Refund Processed \u2014 SPL Education & Training",
      metadata: { learnerName, programmeName: programmeName ?? null, amount, currency, reason, sessionsCancelled },
    },
    () => mg.messages.create(getDomain(), {
      from: getFromEmail(),
      to: [learnerEmail],
      subject: "Refund Processed \u2014 SPL Education & Training",
      html: baseEmailLayout(content),
    }),
  );
}
