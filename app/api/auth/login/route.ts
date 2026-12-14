import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";
import { errorResponse, parseBody } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

// Compared against when the account does not exist, so response timing does
// not reveal whether an email is registered.
let dummyHash: string | null = null;

export async function POST(request: Request) {
  const parsed = await parseBody(request, loginSchema);
  if ("response" in parsed) return parsed.response;
  const { email, password } = parsed.data;

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    dummyHash ??= bcrypt.hashSync("not-a-real-password", 10);
    await verifyPassword(password, dummyHash);
    return errorResponse("Invalid email or password", 401);
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return errorResponse("Invalid email or password", 401);

  const sessionUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    studentId: user.studentId,
  };
  const token = await createSessionToken(sessionUser);
  await setSessionCookie(token);

  return NextResponse.json({
    ok: true,
    role: user.role,
    redirectTo: user.role === "STAFF" ? "/dashboard" : "/my",
  });
}
