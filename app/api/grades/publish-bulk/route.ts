import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { errorResponse, parseBody, requireStaff } from "@/lib/api";
import { logAudit } from "@/lib/audit";

const bulkSchema = z.object({ assessmentId: z.string().min(1) });

export async function POST(request: Request) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;

  const parsed = await parseBody(request, bulkSchema);
  if ("response" in parsed) return parsed.response;
  const { assessmentId } = parsed.data;

  const assessment = await db.assessment.findUnique({ where: { id: assessmentId } });
  if (!assessment) return errorResponse("Assessment not found", 404);

  const now = new Date();
  const result = await db.grade.updateMany({
    where: { assessmentId, published: false },
    data: { published: true, publishedAt: now, publishedByUserId: auth.user.id },
  });

  await logAudit(
    auth.user,
    "RESULT_BULK_PUBLISHED",
    "Assessment",
    assessmentId,
    `Bulk publish: ${result.count} result(s) published for ${assessment.module} ${assessment.title}`,
  );
  return NextResponse.json({ ok: true, publishedCount: result.count });
}
