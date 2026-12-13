import type { ReactNode } from "react";

import { RecaptchaProvider } from "@/providers/RecaptchaProvider";

const AuthLayout = ({ children }: { children: ReactNode }) => (
  <RecaptchaProvider>{children}</RecaptchaProvider>
);

export default AuthLayout;
