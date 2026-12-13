"use client";

import { useGoogleReCaptcha } from "react-google-recaptcha-v3";

const isRecaptchaEnabled =
  process.env.NEXT_PUBLIC_ENABLE_RECAPTCHA === "true";

export function useRecaptcha() {
  const { executeRecaptcha } = useGoogleReCaptcha();

  return {
    executeRecaptcha: isRecaptchaEnabled ? executeRecaptcha : undefined,
  };
}
