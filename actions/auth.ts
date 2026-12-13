"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createUser } from "@/services/user.service";
import { verifyRecaptchaToken } from "@/lib/recaptcha";
import {
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  resendVerificationSchema,
  type RegisterFormData,
  type ForgotPasswordFormData,
  type ResetPasswordFormData,
  type ResendVerificationFormData,
} from "@/lib/validations/auth";

async function getSiteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL;
  }
  const headersList = await headers();
  const host = headersList.get("host") || "localhost:3000";
  const protocol = headersList.get("x-forwarded-proto") || "http";
  return `${protocol}://${host}`;
}

// --- Result types ---

export type ActionResult = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  redirectTo?: string;
};

// --- Server Actions (single-argument to comply with Next.js server action constraints) ---

export async function register(
  input: { data: RegisterFormData; recaptchaToken?: string }
): Promise<ActionResult> {
  // Verify reCAPTCHA
  if (input.recaptchaToken) {
    const captcha = await verifyRecaptchaToken(input.recaptchaToken, "register");
    if (!captcha.success) {
      return { success: false, message: captcha.error || "reCAPTCHA verification failed" };
    }
  }

  // Server-side re-validation
  const parsed = registerSchema.safeParse(input.data);
  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the errors below",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const { fullName, email, phone, password, countryCode } = parsed.data;
  const supabase = await createClient();

  const { data: authData, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role: "LEARNER" },
      emailRedirectTo: `${await getSiteUrl()}/api/v1/auth/callback`,
    },
  });

  if (error) {
    if (
      error.message.includes("already registered") ||
      error.message.includes("already been registered")
    ) {
      return {
        success: false,
        message: "An account with this email already exists. Try logging in instead.",
        fieldErrors: { email: ["This email is already registered"] },
      };
    }
    return { success: false, message: error.message };
  }

  if (authData.user) {
    try {
      await createUser({
        authId: authData.user.id,
        email,
        fullName,
        phone,
        countryCode,
      });
    } catch (dbError) {
      console.error("Failed to create user in database:", dbError);
    }
  }

  return {
    success: true,
    message: "Registration successful! Please check your email to verify your account.",
    redirectTo: "/verify-email",
  };
}

export async function signInWithGoogle(): Promise<{ url: string | null; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await getSiteUrl()}/api/v1/auth/callback`,
    },
  });

  if (error) {
    return { url: null, error: error.message };
  }
  return { url: data.url };
}

// --- Password Reset ---

export async function forgotPassword(
  input: { data: ForgotPasswordFormData; recaptchaToken?: string }
): Promise<ActionResult> {
  if (input.recaptchaToken) {
    const captcha = await verifyRecaptchaToken(input.recaptchaToken, "forgot_password");
    if (!captcha.success) {
      return { success: false, message: captcha.error || "reCAPTCHA verification failed" };
    }
  }

  const parsed = forgotPasswordSchema.safeParse(input.data);
  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the errors below",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const supabase = await createClient();

  const siteUrl = await getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/api/v1/auth/callback?next=/reset-password`,
  });

  if (error) {
    console.error("Failed to send password reset email:", error);
  }

  // Always return success to prevent email enumeration
  return {
    success: true,
    message: "If an account exists with this email, a password reset link has been sent.",
  };
}

export async function resetPassword(
  input: { data: ResetPasswordFormData; recaptchaToken?: string }
): Promise<ActionResult> {
  if (input.recaptchaToken) {
    const captcha = await verifyRecaptchaToken(input.recaptchaToken, "reset_password");
    if (!captcha.success) {
      return { success: false, message: captcha.error || "reCAPTCHA verification failed" };
    }
  }

  const parsed = resetPasswordSchema.safeParse(input.data);
  if (!parsed.success) {
    return {
      success: false,
      message: "Please fix the errors below",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    const isSessionError =
      error.message.includes("session") ||
      error.message.includes("not authenticated") ||
      error.message.includes("refresh_token");
    return {
      success: false,
      message: isSessionError
        ? "Your reset link has expired. Please request a new one."
        : error.message,
    };
  }

  await supabase.auth.signOut();

  return {
    success: true,
    message: "Password reset successful. Please sign in with your new password.",
  };
}

export async function verifyRecaptcha(
  input: { token: string; action: string }
): Promise<ActionResult> {
  const captcha = await verifyRecaptchaToken(input.token, input.action);
  if (!captcha.success) {
    return { success: false, message: captcha.error || "reCAPTCHA verification failed" };
  }
  return { success: true, message: "OK" };
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}

export async function resendVerification(
  input: { data: ResendVerificationFormData }
): Promise<ActionResult> {
  const parsed = resendVerificationSchema.safeParse(input.data);
  if (!parsed.success) {
    return {
      success: false,
      message: "Please enter a valid email address.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${await getSiteUrl()}/api/v1/auth/callback`,
    },
  });

  if (error) {
    console.error("Failed to resend verification email:", error);
  }

  return {
    success: true,
    message: "If an account exists with this email, a new verification link has been sent.",
  };
}
