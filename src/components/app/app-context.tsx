"use client";

import { createContext, useContext } from "react";
import type { BusinessProfile, Me } from "@/lib/api";

export interface AppState {
  me: Me | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  /** Role of the user in the active organisation. */
  role: Me["organisations"][number]["role"] | null;
  /**
   * Business profile of the active organisation.
   * `undefined` = still loading, `null` = not created yet (onboarding pending).
   * Owned by AppShell (the layout never unmounts), so pages always read
   * fresh values — page components themselves are preserved when hidden.
   */
  profile: BusinessProfile | null | undefined;
  profileError: string | null;
  retryProfile: () => void;
  /** Replace the cached profile (called after a successful save). */
  setProfile: (profile: BusinessProfile) => void;
}

export const AppContext = createContext<AppState>({
  me: null,
  loading: true,
  error: null,
  retry: () => {},
  role: null,
  profile: undefined,
  profileError: null,
  retryProfile: () => {},
  setProfile: () => {},
});

export function useApp(): AppState {
  return useContext(AppContext);
}
