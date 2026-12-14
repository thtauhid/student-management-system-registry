import "server-only";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getSession, type SessionUser } from "@/lib/auth";

export function errorResponse(message: string, status: number, details?: unknown): NextResponse {
  return NextResponse.json({ error: message, ...(details ? { details } : {}) }, { status });
}

type AuthResult = { user: SessionUser } | { response: NextResponse };

export async function requireSession(): Promise<AuthResult> {
  const user = await getSession();
  if (!user) return { response: errorResponse("Unauthorized", 401) };
  return { user };
}

export async function requireStaff(): Promise<AuthResult> {
  const result = await requireSession();
  if ("response" in result) return result;
  if (result.user.role !== "STAFF") return { response: errorResponse("Forbidden", 403) };
  return result;
}

export async function requireStudent(): Promise<AuthResult & { studentId?: string }> {
  const result = await requireSession();
  if ("response" in result) return result;
  if (result.user.role !== "STUDENT" || !result.user.studentId) {
    return { response: errorResponse("Forbidden", 403) };
  }
  return { user: result.user, studentId: result.user.studentId };
}

/** Parse + validate a JSON body. Returns either parsed data or a ready 400 response. */
export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<{ data: T } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: errorResponse("Request body must be valid JSON", 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { response: errorResponse("Validation failed", 400, parsed.error.flatten().fieldErrors) };
  }
  return { data: parsed.data };
}
