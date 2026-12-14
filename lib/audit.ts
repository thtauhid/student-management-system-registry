import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";

// Audit entries are written alongside the mutation they describe. Failure to
// audit must never silently succeed the caller — but it also must not roll
// back a completed business operation, so errors are logged, not thrown.
export async function logAudit(
  actor: SessionUser | null,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        actorUserId: actor?.id ?? null,
        actorEmail: actor?.email ?? "system",
        actorRole: actor?.role ?? null,
        action,
        entityType,
        entityId,
        summary,
        metadata: metadata ? (metadata as Prisma.InputJsonValue) : undefined,
      },
    });
  } catch (error) {
    console.error("[audit] failed to write audit log", { action, entityType, entityId, error });
  }
}
