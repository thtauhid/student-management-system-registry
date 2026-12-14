import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, requireSession } from "@/lib/api";
import { readUpload, uploadExists } from "@/lib/storage";

/**
 * Download a submitted file. Staff may fetch any submission; students only
 * their own. Defaults to the latest version; ?version=<id> selects one.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/submissions/[id]/file">) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const submission = await db.submission.findUnique({
    where: { id },
    include: { versions: { orderBy: { submittedAt: "desc" } } },
  });
  if (!submission) return errorResponse("Submission not found", 404);
  if (auth.user.role === "STUDENT" && submission.studentId !== auth.user.studentId) {
    return errorResponse("Forbidden", 403);
  }

  const versionId = new URL(request.url).searchParams.get("version");
  const version = versionId
    ? submission.versions.find((v) => v.id === versionId)
    : submission.versions[0];
  if (!version) return errorResponse("File version not found", 404);
  if (!(await uploadExists(version.storagePath))) return errorResponse("Stored file is missing", 404);

  const buffer = await readUpload(version.storagePath);
  // Header-safe filename: strip quotes, backslashes, controls, and non-Latin-1.
  const safeName = version.fileName.replace(/["\\\u0000-\u001f\u007f-\uffff]/g, "_");
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": version.mimeType,
      "Content-Disposition": `inline; filename="${safeName}"`,
      "Content-Length": String(buffer.length),
      "Cache-Control": "private, no-store",
    },
  });
}
