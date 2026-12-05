"use server";

import type { TryCatchRequest, TryCatchResponse } from "@/types/server-action";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import {
  ACCESS_TOKEN_COOKIE,
  SESSION_COOKIES,
  parseSetCookie,
  type BackendCookie,
} from "@/shared/lib/authCookies";
import { deleteCookie, getCookie } from "./cookies";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

// Clears the whole session. Next.js only permits cookie mutation inside
// Server Actions and Route Handlers, so during a Server Component render
// deleteCookie() throws. The cookies are genuinely removed by the middleware
// sessionExpired=1 branch this redirects into.
async function clearAuthCookies(): Promise<void> {
  for (const name of SESSION_COOKIES) {
    try {
      await deleteCookie(name);
    } catch {
      // Mutation is not permitted in this context; the redirect routes
      // through middleware, which clears the session for real.
    }
  }
}

// Result of the shared internal fetch. serverFetch returns only data;
// serverFetchWithEnvelope returns the full parsed envelope unchanged.
type DoFetchResult = {
  ok: boolean;
  envelope: any;
  responseCookies: BackendCookie[];
  status?: number;
  error?: string;
  errors?: Record<string, string[]> | undefined;
  userData?: object;
  networkFailure?: boolean;
};

// Single internal request/auth implementation shared by serverFetch and
// serverFetchWithEnvelope. It performs the HTTP call, applies the Bearer
// attachment, cache/no-store, parseSetCookie cookie side-channel, the
// 401-with-token clear-and-redirect, the auth/* exemption, redirect-error
// propagation, and the stable network-failure message. It does not refresh or
// retry - that is middleware's job.
async function doFetch(request: TryCatchRequest): Promise<DoFetchResult> {
  try {
    const isFormData = request.body instanceof FormData;
    const isAuthEndpoint = request.url.startsWith("auth/");
    const token = await getCookie(ACCESS_TOKEN_COOKIE);
    const headers: Record<string, string> = {};
    if (!isFormData) {
      headers["Content-Type"] = "application/json";
    }
    if (token) {
      headers["Authorization"] = "Bearer " + token;
    }
    const fetchOptions = {
      method: request.method ?? "GET",
      headers,
      body: isFormData
        ? request.body
        : request.body
          ? JSON.stringify(request.body)
          : undefined,
      cache: request.cache ?? "default",
    } as RequestInit & { next?: { revalidate: number } };
    if (request.cache !== "no-store" && request.revalidate !== undefined) {
      fetchOptions.next = { revalidate: request.revalidate };
    }
    const res = await fetch(API_URL + "/" + request.url, fetchOptions);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      if (res.status === 401 && token && !isAuthEndpoint) {
        await clearAuthCookies();
        const message =
          data?.message || "Your session has expired. Please sign in again.";
        redirect(
          "/sign-in?sessionExpired=1&error=" + encodeURIComponent(message)
        );
      }
      return {
        ok: false,
        envelope: null,
        responseCookies: [],
        status: res.status,
        error: data?.message || "Invalid data, please try again later",
        errors: data?.errors || undefined,
        userData: request.body,
      };
    }
    const resData = await res.json();
    const responseCookies = parseSetCookie(res);
    return {
      ok: true,
      envelope: resData,
      responseCookies,
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return {
      ok: false,
      envelope: null,
      responseCookies: [],
      error: "Unable to reach the server, please try again later",
      networkFailure: true,
    };
  }
}

export async function serverFetch({
  url,
  method = "GET",
  body,
  cache = "default",
  revalidate,
}: TryCatchRequest): Promise<TryCatchResponse> {
  const result = await doFetch({ url, method, body, cache, revalidate });
  if (!result.ok) {
    return {
      success: false,
      error: result.error,
      errors: result.errors,
      userData: result.userData,
      status: result.status,
    };
  }
  return {
    success: true,
    data: result.envelope?.data,
    message: result.envelope?.message,
    ...(result.responseCookies.length > 0
      ? { cookies: result.responseCookies }
      : {}),
  };
}

export type ServerFetchWithEnvelopeResult<
  T extends Record<string, unknown>,
> = {
  success: true;
  envelope: T;
  cookies?: BackendCookie[];
} | {
  success: false;
  status?: number;
  error: string;
  errors?: Record<string, string[]>;
  userData?: object;
};

export async function serverFetchWithEnvelope<
  T extends Record<string, unknown>,
>(
  request: TryCatchRequest,
): Promise<ServerFetchWithEnvelopeResult<T>> {
  const result = await doFetch(request);
  if (!result.ok) {
    return {
      success: false,
      status: result.status,
      error: result.error ?? "Invalid data, please try again later",
      ...(result.errors ? { errors: result.errors } : {}),
      ...(result.userData ? { userData: result.userData } : {}),
    };
  }
  return {
    success: true,
    envelope: result.envelope as T,
    ...(result.responseCookies.length > 0
      ? { cookies: result.responseCookies }
      : {}),
  };
}