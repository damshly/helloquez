import { cache } from "react";
import { cookies } from "next/headers";
import type { User } from "./api-types";
import { ApiError, parseResponse } from "./api-client";

export { ApiError } from "./api-client";

const SERVER_API = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8090";

export async function serverFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const response = await fetch(`${SERVER_API}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  return parseResponse<T>(response);
}

export const getSessionUser = cache(async (): Promise<User | null> => {
  try {
    const result = await serverFetch<{ user: User }>("/v1/me");
    return result.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    return null;
  }
});
