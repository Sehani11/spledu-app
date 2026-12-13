import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWelcomeEmail } from "@/services/email.service";
import {
  getUserByAuthId,
  getUserByAuthIdIncludingDeleted,
  createUser,
} from "@/services/user.service";
import { restoreUser } from "@/lib/soft-delete";
import { isAdminRole } from "@/lib/constants/permissions";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  // Code exchange flow (OAuth or password reset PKCE)
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  if (code) {
    return handleCodeExchange(request, code, next);
  }

  // Email verification OTP flow (existing)
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as "signup" | "email" | null;

  if (!token_hash || !type) {
    return NextResponse.redirect(
      new URL("/verify-email?error=invalid", request.url)
    );
  }

  return handleOtpVerification(request, token_hash, type);
}

// Allowed paths for the `next` parameter to prevent open redirects
const ALLOWED_NEXT_PATHS = ["/reset-password"];

async function handleCodeExchange(request: NextRequest, code: string, next: string | null) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    // If this was a password reset code exchange that failed, redirect to forgot-password
    if (next === "/reset-password") {
      return NextResponse.redirect(
        new URL("/forgot-password?error=expired", request.url)
      );
    }
    return NextResponse.redirect(
      new URL("/login?error=oauth_failed", request.url)
    );
  }

  // If a valid `next` path was provided (e.g., password reset), redirect there directly
  if (next && ALLOWED_NEXT_PATHS.includes(next)) {
    return NextResponse.redirect(new URL(next, request.url));
  }

  const user = data.user;

  // Create or restore DB user record for OAuth user
  try {
    const existingUser = await getUserByAuthId(user.id);
    if (!existingUser) {
      // Check if the user was soft-deleted — restore instead of re-creating
      const deletedUser = await getUserByAuthIdIncludingDeleted(user.id);
      if (deletedUser) {
        await restoreUser(deletedUser.id);
      } else {
        const fullName =
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Learner";

        // Detect country from reverse-proxy headers (Vercel / Cloudflare / ngrok)
        const countryCode =
          request.headers.get("x-vercel-ip-country") ||
          request.headers.get("cf-ipcountry") ||
          undefined;

        await createUser({
          authId: user.id,
          email: user.email || "",
          fullName,
          countryCode: countryCode ?? undefined,
        });

        // Sync default LEARNER role to Supabase metadata (OAuth users have no role yet)
        try {
          const adminClient = createAdminClient();
          await adminClient.auth.admin.updateUserById(user.id, {
            user_metadata: { ...user.user_metadata, role: "LEARNER" },
          });
        } catch (metaError) {
          console.error("Failed to sync role metadata for OAuth user:", metaError);
        }

        // Send welcome email directly for first-time OAuth users (auto-verified by Google)
        await sendWelcomeEmail(user.email || "", fullName);
      }
    }
  } catch (dbError) {
    // DB operations failed — non-blocking, user can still log in
    console.error("Failed to sync OAuth user to database:", dbError);
  }

  // Redirect to role-appropriate dashboard
  const role = (user.user_metadata?.role as string) ?? "";
  const redirectTo = isAdminRole(role) ? "/admin" : "/dashboard";

  return NextResponse.redirect(new URL(redirectTo, request.url));
}

async function handleOtpVerification(
  request: NextRequest,
  token_hash: string,
  type: "signup" | "email"
) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.verifyOtp({
    token_hash,
    type,
  });

  if (error || !data.user) {
    return NextResponse.redirect(
      new URL("/verify-email?error=expired", request.url)
    );
  }

  // Send welcome email directly
  try {
    const dbUser = await getUserByAuthId(data.user.id);
    const fullName =
      dbUser?.fullName ||
      data.user.user_metadata?.full_name ||
      data.user.email?.split("@")[0] ||
      "Learner";

    await sendWelcomeEmail(data.user.email || "", fullName);
  } catch (emailError) {
    // Welcome email failed — non-blocking
    console.error("Failed to send welcome email:", emailError);
  }

  return NextResponse.redirect(
    new URL("/login?verified=true", request.url)
  );
}
