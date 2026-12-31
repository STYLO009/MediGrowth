/**
 * Tiny API client for the FastAPI backend.
 *
 * - Same-origin requests (Next.js rewrites /api/* to the backend), so
 *   session cookies are first-party.
 * - CSRF: mutating requests carry X-CSRF-Token, fetched automatically
 *   from the readable csrf_token cookie.
 */

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

export type Role = "owner" | "editor" | "reviewer" | "viewer";

export interface OrgSummary {
  id: string;
  name: string;
  role: Role;
}

export interface Me {
  user: { id: string; email: string; name: string };
  organisations: OrgSummary[];
  active_organisation_id: string | null;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfToken(): Promise<string | null> {
  const existing = readCookie("csrf_token");
  if (existing) return existing;
  try {
    const res = await fetch("/api/auth/csrf", { credentials: "include" });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrf_token: string };
    return data.csrf_token;
  } catch {
    return null;
  }
}

function detailFrom(payload: unknown, status: number): string {
  const d = (payload as { detail?: unknown } | null)?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) {
    return d
      .map((item) => (item && typeof item === "object" && "msg" in item ? String(item.msg) : String(item)))
      .join(", ");
  }
  return `Request failed (${status})`;
}

export async function apiFetch<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = await ensureCsrfToken();
    if (token) headers["X-CSRF-Token"] = token;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      credentials: "include",
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the backend running?");
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!res.ok) throw new ApiError(res.status, detailFrom(payload, res.status));
  return payload as T;
}

export const auth = {
  me: () => apiFetch<Me>("/api/auth/me"),
  login: (email: string, password: string) =>
    apiFetch<Me>("/api/auth/login", { method: "POST", body: { email, password } }),
  register: (input: { name: string; email: string; password: string; organisation_name?: string }) =>
    apiFetch<Me>("/api/auth/register", { method: "POST", body: input }),
  logout: () => apiFetch<void>("/api/auth/logout", { method: "POST", body: {} }),
};

export type BusinessType =
  | "hospital"
  | "clinic"
  | "doctor"
  | "diagnostic"
  | "pharmacy"
  | "startup"
  | "agency";

export interface BusinessProfile {
  id: string;
  organisation_id: string;
  business_type: BusinessType;
  brand_name: string;
  city: string | null;
  languages: string[] | null;
  description: string | null;
  services: string[] | null;
  target_audience: string | null;
  website: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessProfileInput {
  business_type: BusinessType;
  brand_name: string;
  city?: string | null;
  languages?: string[];
  description?: string | null;
  services?: string[];
  target_audience?: string | null;
  website?: string | null;
}

export const profile = {
  /** null = onboarding not completed yet. */
  get: () => apiFetch<BusinessProfile | null>("/api/business-profile"),
  save: (input: BusinessProfileInput) =>
    apiFetch<BusinessProfile>("/api/business-profile", { method: "PUT", body: input }),
};

export const organisations = {
  activate: (id: string) =>
    apiFetch<{ active_organisation_id: string }>(`/api/organisations/${id}/activate`, {
      method: "POST",
      body: {},
    }),
};
