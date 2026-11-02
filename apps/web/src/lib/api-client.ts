import type { ImportIssue } from "./api-types";

const BROWSER_API = process.env.NEXT_PUBLIC_API_BASE ?? "/api";

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: { field: string; code: string; message: string }[];
  issues?: ImportIssue[];

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: { field: string; code: string; message: string }[],
    issues?: ImportIssue[],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.issues = issues;
  }
}

export async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new ApiError(
      response.status,
      error.code ?? "request_failed",
      error.message ?? "The request failed.",
      error.fields,
      error.issues,
    );
  }
  return payload as T;
}

export async function browserFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BROWSER_API}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  return parseResponse<T>(response);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
