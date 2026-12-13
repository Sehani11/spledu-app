"use client";

import type { ReactNode } from "react";

import { GoogleReCaptchaProvider } from "react-google-recaptcha-v3";

const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
const isRecaptchaEnabled = process.env.NEXT_PUBLIC_ENABLE_RECAPTCHA === "true";

export const RecaptchaProvider = ({ children }: { children: ReactNode }) =>
  isRecaptchaEnabled ? (
    <GoogleReCaptchaProvider reCaptchaKey={recaptchaSiteKey}>
      {children}
    </GoogleReCaptchaProvider>
  ) : (
    <>{children}</>
  );
