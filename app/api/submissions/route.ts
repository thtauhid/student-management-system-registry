import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, requireStudent } from "@/lib/api";
import { ALLOWED_MIME_TYPES, saveUpload } from "@/lib/storage";
import { logAudit } from "@/lib/audit";

/** The signed-in student's submissions (staff use /api/assessments/[id]). */
export async function GET() {
  const auth = await requireStudent();
  if ("response" in auth) return auth.response;

  const submissions = await db.submission.findMany({
    where: { studentId: auth.studentId },
    include: {
      assessment: true,
      versions: { orderBy: { submittedAt: "desc" } },
      grade: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  // Students only ever receive grades that have been published, and never
  // server-side storage paths (data-security guide: minimal DTOs).
  return NextResponse.json({
    submissions: submissions.map((s) => ({
      ...s,
      versions: s.versions.map(({ storagePath, ...version }) => {
        void storagePath;
        return version;
      }),
      grade: s.grade?.published ? s.grade : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireStudent();
  if ("response" in auth) return auth.response;

  const maxMb = Number.parseInt(process.env.MAX_UPLOAD_MB ?? "10", 10) || 10;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    // Past the platform's own body limit the body is truncated and parsing
    // throws before we can report the real problem. The platform caps the
    // declared length at ~10 MB (decimal), so anything at/over that in this
    // failure path means oversized — a malformed body under the cap keeps
    // the generic message below.
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength >= maxMb * 1000 * 1000) {
      return errorResponse(`File exceeds the ${maxMb} MB limit`, 400);
    }
    return errorResponse("Expected a multipart form upload", 400);
  }

  const assessmentId = form.get("assessmentId")?.toString();
  const file = form.get("file");
  if (!assessmentId) return errorResponse("assessmentId is required", 400);
  if (!(file instanceof File)) return errorResponse("A file is required", 400);

  const assessment = await db.assessment.findUnique({ where: { id: assessmentId } });
  if (!assessment) return errorResponse("Assessment not found", 404);

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return errorResponse("Only PDF or DOCX files are accepted", 400);
  }
  if (file.size > maxMb * 1024 * 1024) {
    return errorResponse(`File exceeds the ${maxMb} MB limit`, 400);
  }
  if (file.size === 0) return errorResponse("File is empty", 400);

  // Validate BEFORE the side effect (saveUpload): a graded submission must
  // be rejected without writing an orphaned file to disk.
  const existing = await db.submission.findUnique({
    where: { assessmentId_studentId: { assessmentId, studentId: auth.studentId! } },
    include: { grade: true },
  });
  if (existing?.grade) {
    return errorResponse("This work has already been graded and can no longer be changed", 409);
  }

  const { storageName } = await saveUpload(file);
  const now = new Date();
  const isLate = now.getTime() > assessment.deadline.getTime();

  const submission = await db.$transaction(async (tx) => {
    const sub = existing
      ? await tx.submission.update({ where: { id: existing.id }, data: { updatedAt: now } })
      : await tx.submission.create({
          data: { assessmentId, studentId: auth.studentId!, firstSubmittedAt: now, updatedAt: now },
        });
    const version = await tx.submissionVersion.create({
      data: {
        submissionId: sub.id,
        fileName: file.name,
        storagePath: storageName,
        mimeType: file.type,
        fileSize: file.size,
        submittedAt: now,
        isLate,
      },
    });
    return { ...sub, latestVersion: version, versionCount: existing ? undefined : 1 };
  });

  const versionCount = await db.submissionVersion.count({ where: { submissionId: submission.id } });
  await logAudit(
    auth.user,
    "SUBMISSION_UPLOADED",
    "Submission",
    submission.id,
    `${auth.user.name ?? auth.user.email} submitted ${file.name} for ${assessment.module} ${assessment.title} (${isLate ? "late" : "on time"}, version ${versionCount})`,
  );

  // Never expose the server-side storage path, even to the owning student.
  const { storagePath, ...latestVersion } = submission.latestVersion;
  void storagePath;
  return NextResponse.json({ submission: { ...submission, latestVersion, versionCount } }, { status: existing ? 200 : 201 });
}
