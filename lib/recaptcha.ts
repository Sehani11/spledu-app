const RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";
const SCORE_THRESHOLD = 0.5;

interface RecaptchaResponse {
  success: boolean;
  score?: number;
  action?: string;
  "error-codes"?: string[];
}

export async function verifyRecaptchaToken(
  token: string,
  expectedAction: string
): Promise<{ success: boolean; score?: number; error?: string }> {
  // Skip verification when reCAPTCHA is not enabled for this environment
  if (process.env.NEXT_PUBLIC_ENABLE_RECAPTCHA !== "true") {
    return { success: true, score: 1 };
  }

  const secretKey = process.env.RECAPTCHA_SECRET_KEY;

  if (!secretKey) {
    return { success: false, error: "reCAPTCHA not configured" };
  }

  if (!token) {
    return { success: false, error: "No reCAPTCHA token provided" };
  }

  try {
    const response = await fetch(RECAPTCHA_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret: secretKey,
        response: token,
      }),
    });

    const data: RecaptchaResponse = await response.json();

    if (!data.success) {
      return {
        success: false,
        error: `reCAPTCHA verification failed: ${data["error-codes"]?.join(", ") || "unknown error"}`,
      };
    }

    if (data.action && data.action !== expectedAction) {
      return {
        success: false,
        error: `reCAPTCHA action mismatch: expected ${expectedAction}, got ${data.action}`,
      };
    }

    if (data.score !== undefined && data.score < SCORE_THRESHOLD) {
      return {
        success: false,
        score: data.score,
        error: "Suspicious activity detected. Please try again.",
      };
    }

    return { success: true, score: data.score };
  } catch {
    console.error("reCAPTCHA verification request failed");
    // Fail open — don't block the user if Google's API is unreachable
    return { success: true, score: 0 };
  }
}
