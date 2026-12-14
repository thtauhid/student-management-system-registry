import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

// Staff correction of programme catalogue details. Changing the default fee
// only affects fees assigned afterwards — existing charges keep their amount.
const updateProgrammeSchema = z
  .object({
    code: z.string().trim().min(2).max(20).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    defaultFee: z.string().regex(/^\d+(\.\d{1,2})?$/, "Fee must be a positive amount").optional(),
    durationYears: z.number().int().min(1).max(10).nullable().optional(),
  })
  .refine(
    (v) => v.code !== undefined || v.name !== undefined || v.defaultFee !== undefined || v.durationYears !== undefined,
    { message: "Nothing to update" },
  );

export async function PATCH(request: Request, ctx: RouteContext<"/api/programmes/[id]">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const parsed = await parseBody(request, updateProgrammeSchema);
  if ("response" in parsed) return parsed.response;
  const { code, name, defaultFee, durationYears } = parsed.data;

  const programme = await db.programme.findUnique({ where: { id } });
  if (!programme) return errorResponse("Programme not found", 404);

  if (code !== undefined && code !== programme.code) {
    const codeTaken = await db.programme.findFirst({ where: { code, id: { not: id } } });
    if (codeTaken) return errorResponse(`Programme code ${code} already exists`, 409);
  }

  const changes: string[] = [];
  if (code !== undefined && code !== programme.code) changes.push(`code ${programme.code} → ${code}`);
  if (name !== undefined && name !== programme.name) changes.push(`name ${programme.name} → ${name}`);
  if (defaultFee !== undefined && defaultFee !== programme.defaultFee.toString()) {
    changes.push(`default fee £${programme.defaultFee.toString()} → £${defaultFee}`);
  }
  if (durationYears !== undefined && durationYears !== programme.durationYears) {
    changes.push(`duration ${programme.durationYears ?? "—"} → ${durationYears ?? "—"} years`);
  }

  if (changes.length === 0) return NextResponse.json({ programme });

  let updated;
  try {
    updated = await db.programme.update({
      where: { id },
      data: {
        ...(code !== undefined ? { code } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(defaultFee !== undefined ? { defaultFee } : {}),
        ...(durationYears !== undefined ? { durationYears } : {}),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return errorResponse(`Programme code ${code ?? programme.code} already exists`, 409);
    }
    throw error;
  }

  await logAudit(
    auth.user,
    "PROGRAMME_UPDATED",
    "Programme",
    id,
    `Programme ${updated.code} (${updated.name}) updated: ${changes.join("; ")}`,
  );
  return NextResponse.json({ programme: updated });
}
