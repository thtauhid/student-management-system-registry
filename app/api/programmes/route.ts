import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const createProgrammeSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  defaultFee: z.string().regex(/^\d+(\.\d{1,2})?$/, "Fee must be a positive amount"),
  durationYears: z.number().int().min(1).max(10).optional(),
});

export async function GET() {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const programmes = await db.programme.findMany({
    include: { _count: { select: { students: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ programmes });
}

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, createProgrammeSchema);
  if ("response" in parsed) return parsed.response;
  const { code, name, defaultFee, durationYears } = parsed.data;

  const existing = await db.programme.findUnique({ where: { code } });
  if (existing) return errorResponse(`Programme code ${code} already exists`, 409);

  let programme;
  try {
    programme = await db.programme.create({
      data: { code, name, defaultFee, durationYears: durationYears ?? null },
    });
  } catch (error) {
    // Race with the pre-check above: the unique code was taken concurrently.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse(`Programme code ${code} already exists`, 409);
    }
    throw error;
  }
  await logAudit(auth.user, "PROGRAMME_CREATED", "Programme", programme.id, `Programme ${code} (${name}) created with default fee £${defaultFee}`);
  return NextResponse.json({ programme }, { status: 201 });
}
