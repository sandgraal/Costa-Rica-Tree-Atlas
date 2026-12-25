"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

/**
 * Client boundary for next-auth's `SessionProvider`.
 *
 * `useSession()` returns `undefined` in production when no provider is mounted,
 * so any page whose client components call it must be wrapped in this. It is
 * mounted per page rather than in the locale layout because it requests
 * `/api/auth/session` on mount, which the public static pages do not need.
 */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
