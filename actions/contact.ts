"use server";

import { z } from "zod";
import { verifyRecaptchaToken } from "@/lib/recaptcha";
import {
  sendContactNotificationToAdmin,
  sendContactConfirmationToVisitor,
} from "@/services/email.service";
import { prisma } from "@/lib/prisma";
import type { ActionResult } from "@/actions/auth";

const contactSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must not exceed 100 characters"),
  email: z.string().email("Please enter a valid email address"),
  subject: z
    .string()
    .min(2, "Subject must be at least 2 characters")
    .max(200, "Subject must not exceed 200 characters"),
  message: z
    .string()
    .min(10, "Message must be at least 10 characters")
    .max(5000, "Message must not exceed 5000 characters"),
});

type ContactFormData = z.infer<typeof contactSchema>;

export async function submitContactForm(input: {
  data: ContactFormData;
  recaptchaToken?: string;
}): Promise<ActionResult> {
  // Verify reCAPTCHA
  const captcha = await verifyRecaptchaToken(
    input.recaptchaToken || "",
    "contact"
  );
  if (!captcha.success) {
    return {
      success: false,
      message: captcha.error || "Suspicious activity detected. Please try again.",
    };
  }

  // Server-side validation
  const parsed = contactSchema.safeParse(input.data);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0]?.toString() || "unknown";
      fieldErrors[field] = fieldErrors[field] || [];
      fieldErrors[field].push(issue.message);
    }
    return { success: false, message: "Validation failed", fieldErrors };
  }

  const { name, email, subject, message } = parsed.data;

  // Persist the inquiry first so it's never lost even if email fails
  await prisma.contactInquiry.create({
    data: { name, email, subject, message },
  });

  try {
    await sendContactNotificationToAdmin({ name, email, subject, message });
    await sendContactConfirmationToVisitor({ name, email, subject });
  } catch (error) {
    console.error("Failed to send contact emails:", error);
    // Inquiry is already saved — still return success to the user
  }

  return {
    success: true,
    message: "Your inquiry has been submitted successfully.",
  };
}
