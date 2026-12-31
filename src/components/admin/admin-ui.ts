"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAuth, onIdTokenChanged, type User } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";

export type AdminGate = {
  /** Admin verified AND an ID token is minted — safe to fire authorized fetches. */
  ready: boolean;
  denied: boolean;
  /** Still resolving the signed-in user's admin status. */
  loading: boolean;
  /** Verification failed for a transport/server/session reason (retryable). */
  error: string | null;
  /** Re-run admin verification (clears a previous failure). */
  retry: () => void;
  token: string | null;
  /** Auth headers for admin API calls. */
  headers: Record<string, string>;
  /** Current admin's role ("admin", "moderator", "teacher" …) — null while loading. */
  role: string | null;
  /** Permission categories granted by the admin's role. */
  permissions: string[];
};

/** Shared admin access gate — verifies the signed-in user is an admin. */
type GateResult = {
  uid: string;
  isAdmin: boolean;
  role: string;
  permissions: string[];
  token: string | null;
};

type GateCheck =
  | { status: "ok"; gate: GateResult }
  | { status: "denied"; gate: GateResult }
  | { status: "error"; message: string };

// Cross-instance gate cache: every useAdminGate hook (shell + page + widgets)
// shares one in-flight request and one cached result, so client-side
// navigation never refires /api/admin and never flashes a loader.
const GATE_CACHE_TTL_MS = 5 * 60_000;
const GATE_TOKEN_TIMEOUT_MS = 15_000;
const GATE_REQUEST_TIMEOUT_MS = 15_000;
const GATE_SESSION_PREFIX = "medispark:admin-gate:";

let memoryGate: { uid: string; result: GateResult; at: number } | null = null;
let gateInFlight: { uid: string; promise: Promise<GateCheck> } | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function gateErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    if (/timeout|timed out/i.test(error.message)) return error.message;
    if (/network|failed to fetch|load failed/i.test(error.message)) {
      return "Could not reach the server to verify admin access. Check your connection and try again.";
    }
    return error.message;
  }
  return fallback;
}

function readSessionGate(uid: string): GateResult | null {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(GATE_SESSION_PREFIX + uid);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      at?: number;
      role?: string;
      permissions?: string[];
    };
    if (!parsed || typeof parsed.at !== "number") return null;
    if (Date.now() - parsed.at > GATE_CACHE_TTL_MS) return null;
    return {
      uid,
      isAdmin: true,
      role: typeof parsed.role === "string" ? parsed.role : "admin",
      permissions: Array.isArray(parsed.permissions)
        ? parsed.permissions.map(String)
        : [],
      token: null,
    };
  } catch {
    return null;
  }
}

function readCachedGate(
  uid: string,
): (GateResult & { fresh: boolean; at: number }) | null {
  let carryToken: string | null = null;
  if (memoryGate && memoryGate.uid === uid) {
    // Honor cache only within TTL — never serve stale past expiry.
    if (Date.now() - memoryGate.at < GATE_CACHE_TTL_MS) {
      return { ...memoryGate.result, fresh: true, at: memoryGate.at };
    }
    carryToken = memoryGate.result.token;
    memoryGate = null;
  }
  const session = readSessionGate(uid);
  if (session) {
    // Session stores role only (token:null) — never clobber a minted token.
    const merged = carryToken ? { ...session, token: carryToken } : session;
    memoryGate = { uid, result: merged, at: Date.now() };
    return { ...merged, fresh: true, at: Date.now() };
  }
  return null;
}

function clearMemoryGate(uid?: string): void {
  if (!uid || (memoryGate && memoryGate.uid === uid)) memoryGate = null;
  if (!uid) gateInFlight = null;
}

function applyGateResult(uid: string, result: GateResult): void {
  memoryGate = { uid, result, at: Date.now() };
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const key = GATE_SESSION_PREFIX + uid;
      if (result.isAdmin) {
        window.sessionStorage.setItem(
          key,
          JSON.stringify({
            at: Date.now(),
            role: result.role,
            permissions: result.permissions,
          }),
        );
      } else {
        // Never leave a stale admin role cached after a confirmed denial.
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Cache is best-effort (private mode etc.).
  }
}

async function fetchSharedGate(user: User): Promise<GateCheck> {
  const uid = user.uid;
  if (gateInFlight && gateInFlight.uid === uid) return gateInFlight.promise;
  const promise = (async (): Promise<GateCheck> => {
    let idToken: string;
    try {
      idToken = await withTimeout(
        user.getIdToken(),
        GATE_TOKEN_TIMEOUT_MS,
        "Timed out while preparing your admin session. Please try again.",
      );
    } catch (error) {
      return {
        status: "error",
        message: gateErrorMessage(
          error,
          "Could not prepare your admin session. Please sign in again.",
        ),
      };
    }

    const controller = new AbortController();
    const requestTimer = setTimeout(
      () => controller.abort(),
      GATE_REQUEST_TIMEOUT_MS,
    );
    try {
      const response = await fetch("/api/admin", {
        headers: { Authorization: `Bearer ${idToken}` },
        cache: "no-store",
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => null)) as
        | { isAdmin?: boolean; role?: string; permissions?: string[]; error?: string }
        | null;

      if (response.ok && data?.isAdmin === true) {
        return {
          status: "ok",
          gate: {
            uid,
            isAdmin: true,
            role: data.role ?? "admin",
            permissions: Array.isArray(data.permissions)
              ? data.permissions.map(String)
              : [],
            token: idToken,
          },
        };
      }
      if (response.ok && data?.isAdmin === false) {
        return {
          status: "denied",
          gate: { uid, isAdmin: false, role: "admin", permissions: [], token: idToken },
        };
      }

      if (response.status === 401 || response.status === 403) {
        return {
          status: "error",
          message:
            "Your session could not be verified. It may have expired — please sign in again.",
        };
      }
      return {
        status: "error",
        message:
          typeof data?.error === "string" && data.error.trim().length > 0
            ? data.error
            : `Admin verification failed (server returned ${response.status}). Please try again.`,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return {
          status: "error",
          message: "Admin verification timed out. Check your connection and try again.",
        };
      }
      return {
        status: "error",
        message: gateErrorMessage(
          error,
          "Could not reach the server to verify admin access. Check your connection and try again.",
        ),
      };
    } finally {
      clearTimeout(requestTimer);
    }
  })();
  gateInFlight = { uid, promise };
  try {
    return await promise;
  } finally {
    if (gateInFlight?.promise === promise) gateInFlight = null;
  }
}

export function useAdminGate(): AdminGate {
  const { user, authLoading } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(() =>
    user ? readCachedGate(user.uid)?.isAdmin ?? null : null,
  );
  const [token, setToken] = useState<string | null>(() =>
    user ? readCachedGate(user.uid)?.token ?? null : null,
  );
  const [role, setRole] = useState<string | null>(() =>
    user ? (readCachedGate(user.uid)?.role ?? null) : null,
  );
  const [permissions, setPermissions] = useState<string[]>(() =>
    user ? (readCachedGate(user.uid)?.permissions ?? []) : [],
  );
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const retry = useCallback(() => {
    if (user) clearMemoryGate(user.uid);
    setError(null);
    setIsAdmin((prev) => (prev === false ? null : prev));
    setRetryNonce((n) => n + 1);
  }, [user]);

  // Admin check — shared across every hook instance: one network request per
  // user, cached for 5 minutes so page-to-page navigation is instant.
  const lastUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading || !user) return;
    const uid = user.uid;
    // New user (login switch): drop stale state, resolve below.
    if (lastUidRef.current !== null && lastUidRef.current !== uid) {
      clearMemoryGate(lastUidRef.current);
      setIsAdmin(null);
      setRole(null);
      setPermissions([]);
      setToken(null);
      setError(null);
    }
    lastUidRef.current = uid;
    let cancelled = false;

    const applyResult = (result: GateResult) => {
      if (result.uid !== uid) return;
      applyGateResult(uid, result);
      setError(null);
      if (result.token) {
        setToken((prev) => (prev === result.token ? prev : result.token));
      }
      if (result.isAdmin) {
        setIsAdmin(true);
        setRole(result.role);
        setPermissions(result.permissions);
      } else {
        setIsAdmin(false);
        setRole(null);
        setPermissions([]);
      }
    };

    const applyCheck = (check: GateCheck, showError: boolean) => {
      if (cancelled) return;
      if (check.status === "ok" || check.status === "denied") {
        applyResult(check.gate);
        return;
      }
      if (showError) {
        setIsAdmin(null);
        setRole(null);
        setPermissions([]);
        setError(check.message);
      }
    };

    const cached = readCachedGate(uid);
    if (cached) {
      // Paint instantly from cache while the server check confirms it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsAdmin(cached.isAdmin);
      if (cached.isAdmin) {
        setRole(cached.role);
        setPermissions(cached.permissions);
      }
      if (cached.token) {
        setToken((prev) => (prev === cached.token ? prev : cached.token));
      } else {
        // Fresh role cache but no token yet — mint one silently.
        void withTimeout(
          user.getIdToken(),
          GATE_TOKEN_TIMEOUT_MS,
          "Timed out while preparing your admin session. Please try again.",
        )
          .then((t) => {
            if (!cancelled) {
              setToken((prev) => (prev === t ? prev : t));
              setError(null);
            }
          })
          .catch((err) => {
            if (cancelled) return;
            setError(
              gateErrorMessage(
                err,
                "Could not prepare your admin session. Please sign in again.",
              ),
            );
          });
      }
      // Always re-check role/permissions server-side when coming from the
      // session cache (or when the cached role had no token), so permission
      // changes are picked up. Keep the cached UI on background failure.
      if (cached.isAdmin && (!cached.token || !cached.fresh)) {
        void fetchSharedGate(user).then((check) => {
          applyCheck(check, !cached.token);
        });
      }
      return () => {
        cancelled = true;
      };
    }

    void fetchSharedGate(user).then((check) => applyCheck(check, true));
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, retryNonce]);

  // Signed out: drop any previous user's gate state so a stale `ready`
  // can never leak into the logged-out UI.
  useEffect(() => {
    if (!authLoading && !user) {
      lastUidRef.current = null;
      clearMemoryGate();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsAdmin(null);
      setRole(null);
      setPermissions([]);
      setToken(null);
      setError(null);
      try {
        if (typeof window !== "undefined" && window.sessionStorage) {
          const keys: string[] = [];
          for (let i = 0; i < window.sessionStorage.length; i += 1) {
            const key = window.sessionStorage.key(i);
            if (key && key.startsWith(GATE_SESSION_PREFIX)) keys.push(key);
          }
          for (const key of keys) window.sessionStorage.removeItem(key);
        }
      } catch {
        // Best-effort.
      }
    }
  }, [authLoading, user]);

  // Keep the token fresh: Firebase rotates ID tokens hourly. A transient
  // refresh failure must NOT clear the stored token — falling back to no
  // Authorization would turn every later admin request (including Refresh)
  // into a 401. Keep the previous token; the next rotation retries.
  useEffect(() => {
    if (!user) return;
    return onIdTokenChanged(getAuth(), (refreshed) => {
      if (refreshed?.uid !== user.uid) return;
      void refreshed
        ?.getIdToken()
        .then((t) => setToken((prev) => (prev === t ? prev : t)))
        .catch(() => undefined);
    });
  }, [user]);

  const denied =
    (!authLoading && !user) || (authLoading === false && isAdmin === false);
  // `ready` requires a minted ID token, not just a cached role. The Lightning
  // gate cache paints the role instantly, but the token is minted
  // asynchronously right after — firing data fetches on role-only readiness
  // sent them out with empty Authorization headers, producing a false 401 →
  // "Try Again" → false-empty flash cycle. Waiting for the (locally cached,
  // ~instant) token keeps the fast shell while guaranteeing every gated fetch
  // is actually authorized.
  const ready =
    !authLoading && isAdmin === true && token !== null && error === null;
  const loading =
    authLoading || (!!user && !denied && !error && !ready);

  const headers = useMemo<Record<string, string>>(
    () => (token ? { Authorization: `Bearer ${token}` } : ({} as Record<string, string>)),
    [token],
  );

  return {
    ready,
    denied,
    loading,
    error,
    retry,
    token,
    headers,
    role,
    permissions,
  };
}

/**
 * Shared admin status for legacy admin pages/components. Reuses the same
 * cross-instance gate as AdminShell (one request, bounded timeout, retryable
 * error state) instead of firing a second unbounded `/api/admin` request.
 */
export function useAdminStatus(): "checking" | "admin" | "denied" {
  const gate = useAdminGate();
  if (gate.ready) return "admin";
  if (gate.denied || gate.error) return "denied";
  return "checking";
}

/**
 * Canonical authorization re-exports — the single source of truth lives in
 * `src/lib/admin-access.ts` (dependency-free, safe for client bundles).
 * Do NOT redefine the role matrix or the control map here.
 */
export {
  ALL_PERMISSIONS,
  DEFAULT_PERMISSIONS_BY_ROLE,
  ADMIN_CONTROL_PERMISSIONS,
  ADMIN_ONLY_PERMISSIONS,
  PUBLIC_EXAM_PERMISSIONS,
  AVAILABLE_ROLES,
  ROLE_LABELS,
  normalizeControlPath,
  resolveControlPermissions,
  hasControlAccess,
  hasAnyPermission,
  hasAdminPermission,
  hasPublicExamAccess,
} from "@/lib/admin-access";
export type { AdminPermission, AdminRole } from "@/lib/admin-access";

export type Notice = { kind: "success" | "error"; text: string };

export const noticeClass = (notice: Notice): string =>
  `mt-6 rounded-xl border px-4 py-3 text-sm font-semibold ${
    notice.kind === "success"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 admin-dark:border-emerald-500/20 admin-dark:bg-emerald-500/10 admin-dark:text-emerald-400"
      : "border-red-500/30 bg-red-500/10 text-red-600 admin-dark:text-red-400"
  }`;

// Unified SaaS card — clean surface, subtle border, gentle elevation.
export const cardClass =
  "rounded-2xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] shadow-sm shadow-black/[0.03] transition-all duration-200 hover:border-primary-500/30 hover:shadow-md hover:shadow-[#c8102e]/[0.07]";

export const inputClass =
  "w-full rounded-xl border border-[var(--admin-input-border)] bg-[var(--admin-input-bg)] px-3.5 py-2.5 text-sm text-[var(--admin-text)] outline-none transition placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15";

export const labelClass =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-neutral-500 admin-dark:text-neutral-400";

export const buttonPrimaryClass =
  "rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-900/20 transition hover:bg-primary-700 hover:shadow-lg hover:shadow-primary-900/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const buttonSecondaryClass =
  "rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-bg-soft)] px-4 py-2 text-xs font-semibold text-[var(--admin-text)] transition hover:border-primary-500/40 hover:bg-primary-500/5 active:scale-[0.98]";

export const buttonDangerClass =
  "flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:border-red-300 hover:bg-red-100 hover:text-red-700 admin-dark:border-red-500/25 admin-dark:bg-red-500/10 admin-dark:text-red-400 admin-dark:hover:bg-red-500/20";

export const badgeClass =
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide";

export const badgeSuccessClass =
  "border-emerald-200 bg-emerald-50 text-emerald-700 admin-dark:border-emerald-500/20 admin-dark:bg-emerald-500/10 admin-dark:text-emerald-400";

export const badgeWarningClass =
  "border-amber-200 bg-amber-50 text-amber-700 admin-dark:border-amber-500/20 admin-dark:bg-amber-500/10 admin-dark:text-amber-400";

export const badgeInfoClass =
  "border-primary-200 bg-primary-50 text-primary-700 admin-dark:border-primary-500/25 admin-dark:bg-primary-500/10 admin-dark:text-primary-300";

export const badgeDangerClass =
  "border-red-200 bg-red-50 text-red-700 admin-dark:border-red-500/20 admin-dark:bg-red-500/10 admin-dark:text-red-400";

export const tableHeaderClass =
  "bg-[var(--admin-bg-soft)] text-[var(--admin-muted)]";

export const tableRowClass =
  "border-b border-[var(--admin-card-border)] transition hover:bg-[var(--admin-bg-soft)]";
