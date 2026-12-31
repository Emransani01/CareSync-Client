"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { ApiError } from "@/lib/api/client";
import {
  login as loginRequest,
  logoutSession,
  googleAuthorizationUrl,
  refreshSession,
  registerOperator as registerOperatorRequest,
  registerPatient as registerPatientRequest,
  updateProfile as updateProfileRequest,
  type AuthSessionResponse,
  type LoginInput,
  type OperatorRegistrationInput,
  type PatientRegistrationInput,
  type ProfileUpdateInput,
  type PublicUser,
  type UserRole,
} from "@/lib/api/auth";
import { CSRF_COOKIE_NAME, readCookie } from "@/lib/api/csrf";
import {
  PROFILE_IMAGE_MAX_BYTES,
  PROFILE_IMAGE_MIME_TYPES,
  uploadProfileImage,
  type ProfileImageMimeType,
} from "@/lib/api/uploads";

type AuthSessionData = AuthSessionResponse["data"];

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthContextValue {
  status: AuthStatus;
  user: PublicUser | null;
  /**
   * Short-lived Bearer token kept in memory only. It is never written to
   * localStorage/sessionStorage; a reload restores the session through the
   * HttpOnly refresh cookie instead.
   */
  accessToken: string | null;
  isAuthenticated: boolean;
  login(input: LoginInput): Promise<PublicUser>;
  registerPatient(input: PatientRegistrationInput): Promise<PublicUser>;
  registerOperator(input: OperatorRegistrationInput): Promise<PublicUser>;
  logout(): Promise<boolean>;
  /** Opens Google's consent popup and restores the session when it completes. */
  loginWithGoogle(): Promise<PublicUser | null>;
  /** Rotates the refresh session. Returns null when the session is gone. */
  refresh(): Promise<PublicUser | null>;
  /** Updates the signed-in user's allowlisted profile fields. */
  updateProfile(input: ProfileUpdateInput): Promise<PublicUser>;
  /** Uploads a validated image and persists it as the avatar URL. */
  uploadAvatar(file: File): Promise<string>;
  /**
   * Latest access token synchronously (also after a refresh). The token is
   * still memory-only and never persisted.
   */
  getAccessToken(): string | null;
  /**
   * Monotonic authentication generation. Changes when a new session is
   * established or pending refresh work is invalidated.
   */
  getAuthGeneration(): number;
  hasRole(...roles: UserRole[]): boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

type RefreshFlight = {
  controller: AbortController;
  promise: Promise<PublicUser | null>;
};

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSessionData | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const accessTokenRef = useRef<string | null>(null);
  const refreshFlightRef = useRef<RefreshFlight | null>(null);
  const authEpochRef = useRef(0);
  const logoutInProgressRef = useRef(0);

  const applySession = useCallback((data: AuthSessionData) => {
    accessTokenRef.current = data.accessToken;
    setSession(data);
    setStatus("authenticated");
  }, []);

  const clearSession = useCallback(() => {
    accessTokenRef.current = null;
    setSession(null);
    setStatus("unauthenticated");
  }, []);

  const cancelInFlightRefresh = useCallback(() => {
    authEpochRef.current += 1;
    const flight = refreshFlightRef.current;
    refreshFlightRef.current = null;
    flight?.controller.abort();
  }, []);

  /**
   * Rotates the refresh session once for every caller that arrives while a
   * refresh is in flight. Results from an invalidated generation (for example
   * after logout) are ignored so they cannot restore a stale session.
   */
  const refresh = useCallback((): Promise<PublicUser | null> => {
    if (logoutInProgressRef.current > 0) {
      return Promise.resolve(null);
    }
    const existing = refreshFlightRef.current;
    if (existing) {
      return existing.promise;
    }

    const epoch = authEpochRef.current;
    const controller = new AbortController();
    const flight: RefreshFlight = {
      controller,
      promise: Promise.resolve<PublicUser | null>(null),
    };
    flight.promise = (async () => {
      try {
        const response = await refreshSession({ signal: controller.signal });
        if (authEpochRef.current !== epoch) {
          return null;
        }
        applySession(response.data);
        return response.data.user;
      } catch (error) {
        if (authEpochRef.current !== epoch || isAbortError(error)) {
          return null;
        }
        // 401/403 (expired or missing refresh session) and network failures
        // both leave the visitor signed out; no toast on silent bootstrap.
        clearSession();
        return null;
      } finally {
        if (refreshFlightRef.current === flight) {
          refreshFlightRef.current = null;
        }
      }
    })();
    refreshFlightRef.current = flight;
    return flight.promise;
  }, [applySession, clearSession]);

  // Restore the session on load through the shared single-flight refresh path.
  // The CSRF cookie is readable at Path=/; when it is absent there is nothing
  // to restore, so no request is made.
  //
  // Do not cancel this refresh in the effect cleanup: React StrictMode runs
  // setup -> cleanup -> setup during development, which would abort the first
  // rotation and start a second one with the same refresh cookie. The Server
  // treats that replay as refresh-token reuse and revokes the whole session
  // family. The startup refresh is invalidated only by explicit session
  // changes (login, registration, logout) through cancelInFlightRefresh.
  useEffect(() => {
    async function restoreSession() {
      if (!readCookie(CSRF_COOKIE_NAME)) {
        clearSession();
        return;
      }
      await refresh();
    }

    void restoreSession();
  }, [clearSession, refresh]);

  const login = useCallback(
    async (input: LoginInput): Promise<PublicUser> => {
      const response = await loginRequest(input);
      cancelInFlightRefresh();
      applySession(response.data);
      return response.data.user;
    },
    [applySession, cancelInFlightRefresh],
  );

  const registerPatient = useCallback(
    async (input: PatientRegistrationInput): Promise<PublicUser> => {
      const response = await registerPatientRequest(input);
      cancelInFlightRefresh();
      applySession(response.data);
      return response.data.user;
    },
    [applySession, cancelInFlightRefresh],
  );

  const registerOperator = useCallback(
    async (input: OperatorRegistrationInput): Promise<PublicUser> => {
      const response = await registerOperatorRequest(input);
      cancelInFlightRefresh();
      applySession(response.data);
      return response.data.user;
    },
    [applySession, cancelInFlightRefresh],
  );

  /**
   * Google sign-in without a server redirect back to the client: open the
   * server OAuth flow in a popup, wait for the callback completion signal (or
   * the rotated CSRF cookie as a fallback), then use the newly issued refresh
   * cookie to restore the session in this tab.
   */
  const loginWithGoogle = useCallback(async (): Promise<PublicUser | null> => {
    if (typeof window === "undefined") {
      return null;
    }
    const authorizationUrl = googleAuthorizationUrl();
    const expectedServerOrigin = new URL(
      authorizationUrl,
      window.location.origin,
    ).origin;
    const initialCsrf = readCookie(CSRF_COOKIE_NAME);
    const popup = window.open(
      authorizationUrl,
      "caresync-google-oauth",
      "popup=yes,width=520,height=680",
    );
    if (!popup) {
      throw new ApiError(
        0,
        "GOOGLE_POPUP_BLOCKED",
        "Allow pop-ups for this site to continue with Google sign-in.",
      );
    }

    return new Promise<PublicUser | null>((resolve, reject) => {
      const startedAt = Date.now();
      const timer: { id?: number } = {};
      let settled = false;
      let claiming = false;

      const cleanup = () => {
        if (timer.id !== undefined) {
          window.clearInterval(timer.id);
          timer.id = undefined;
        }
        window.removeEventListener("message", onMessage);
      };

      const finish = (user: PublicUser | null) => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        try {
          popup.close();
        } catch {
          // Cross-origin popup may already be closed; nothing to do.
        }
        resolve(user);
      };

      const fail = (error: unknown) => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        try {
          popup.close();
        } catch {
          // Cross-origin popup may already be closed; nothing to do.
        }
        reject(error);
      };

      const claimSession = () => {
        if (settled || claiming) {
          return;
        }
        claiming = true;
        void refresh().then(
          (user) =>
            user
              ? finish(user)
              : fail(
                  new ApiError(
                    502,
                    "GOOGLE_SESSION_RESTORE_FAILED",
                    "Google sign-in could not be confirmed. Please try again.",
                  ),
                ),
          fail,
        );
      };

      const onMessage = (event: MessageEvent<unknown>) => {
        if (settled) {
          return;
        }
        // Strict origin + source validation: only accept messages from the
        // configured API origin and the popup we opened.
        if (event.origin !== expectedServerOrigin || event.source !== popup) {
          return;
        }
        const data = event.data;
        if (!data || typeof data !== "object") {
          return;
        }
        const payload = data as {
          type?: unknown;
          ok?: unknown;
          code?: unknown;
        };
        if (payload.type !== "caresync:google-oauth") {
          return;
        }
        if (payload.ok === true) {
          claimSession();
          return;
        }
        if (payload.ok === false) {
          fail(
            new ApiError(
              400,
              typeof payload.code === "string"
                ? payload.code
                : "GOOGLE_OAUTH_FAILED",
              "Google sign-in could not be completed.",
            ),
          );
        }
      };

      window.addEventListener("message", onMessage);

      timer.id = window.setInterval(() => {
        if (Date.now() - startedAt > 5 * 60 * 1000) {
          finish(null);
          return;
        }
        const csrf = readCookie(CSRF_COOKIE_NAME);
        // Fallback for environments where postMessage is unavailable but the
        // callback cookies were stored (scoped Lax on the Google callback).
        if (!claiming && csrf && csrf !== initialCsrf) {
          claimSession();
          return;
        }
        if (popup.closed) {
          finish(null);
        }
      }, 500);
    });
  }, [refresh]);

  const logout = useCallback(async (): Promise<boolean> => {
    logoutInProgressRef.current += 1;
    cancelInFlightRefresh();
    let revoked = true;
    try {
      await logoutSession();
    } catch {
      // Always clear local state. A 401/403 means the server session is
      // already invalid; network/5xx failures mean it will expire on its own.
      revoked = false;
    } finally {
      clearSession();
      logoutInProgressRef.current -= 1;
    }
    if (revoked) {
      toast.success("Signed out successfully.");
    } else {
      toast.warning("You have been signed out on this device.");
    }

    return revoked;
  }, [cancelInFlightRefresh, clearSession]);

  const updateProfile = useCallback(
    async (input: ProfileUpdateInput): Promise<PublicUser> => {
      if (!session) {
        throw new ApiError(
          401,
          "AUTH_REQUIRED",
          "Sign in to update your profile.",
        );
      }
      const updated = await updateProfileRequest(input, session.accessToken);
      setSession((previous) =>
        previous ? { ...previous, user: updated } : previous,
      );
      return updated;
    },
    [session],
  );

  const uploadAvatar = useCallback(
    async (file: File): Promise<string> => {
      // The ref is updated synchronously on registration/login, so an upload
      // immediately after account creation (before React re-renders) works.
      const accessToken = accessTokenRef.current;
      if (!accessToken) {
        throw new ApiError(
          401,
          "AUTH_REQUIRED",
          "Sign in to upload a profile image.",
        );
      }
      if (!(PROFILE_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
        throw new ApiError(
          400,
          "INVALID_IMAGE_TYPE",
          "Choose a JPEG, PNG, or WebP image.",
        );
      }
      if (file.size > PROFILE_IMAGE_MAX_BYTES) {
        throw new ApiError(
          400,
          "IMAGE_TOO_LARGE",
          "The image must be 5 MB or smaller.",
        );
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      const chunkSize = 0x8000;
      for (let index = 0; index < bytes.length; index += chunkSize) {
        binary += String.fromCharCode(
          ...bytes.subarray(index, index + chunkSize),
        );
      }
      const avatarUrl = await uploadProfileImage(
        {
          mimeType: file.type as ProfileImageMimeType,
          contentBase64: btoa(binary),
        },
        accessToken,
      );
      setSession((previous) =>
        previous
          ? { ...previous, user: { ...previous.user, avatarUrl } }
          : previous,
      );
      return avatarUrl;
    },
    [],
  );

  const hasRole = useCallback(
    (...roles: UserRole[]): boolean =>
      session !== null && roles.includes(session.user.role),
    [session],
  );

  const getAccessToken = useCallback((): string | null => {
    return accessTokenRef.current;
  }, []);

  const getAuthGeneration = useCallback((): number => {
    return authEpochRef.current;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      isAuthenticated: status === "authenticated" && session !== null,
      login,
      registerPatient,
      registerOperator,
      logout,
      loginWithGoogle,
      refresh,
      updateProfile,
      uploadAvatar,
      getAccessToken,
      getAuthGeneration,
      hasRole,
    }),
    [
      status,
      session,
      login,
      registerPatient,
      registerOperator,
      logout,
      loginWithGoogle,
      refresh,
      updateProfile,
      uploadAvatar,
      getAccessToken,
      getAuthGeneration,
      hasRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
