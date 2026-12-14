import "server-only";
import { mkdir, writeFile, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export const ALLOWED_MIME_TYPES = new Map([
  ["application/pdf", ".pdf"],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".docx",
  ],
]);

export function uploadDir(): string {
  const dir = process.env.UPLOAD_DIR ?? "uploads";
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

export function storedFilePath(storageName: string): string {
  // storageName is server-generated; reject anything path-like defensively.
  const safe = path.basename(storageName);
  return path.join(uploadDir(), safe);
}

/** Save an uploaded file under a generated name; returns the stored filename. */
export async function saveUpload(file: File): Promise<{ storageName: string; ext: string }> {
  const ext = ALLOWED_MIME_TYPES.get(file.type);
  if (!ext) throw new Error("UNSUPPORTED_TYPE");
  const storageName = `${randomUUID()}${ext}`;
  await mkdir(uploadDir(), { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(storedFilePath(storageName), buffer);
  return { storageName, ext };
}

export async function readUpload(storageName: string): Promise<Buffer> {
  return readFile(storedFilePath(storageName));
}

export async function uploadExists(storageName: string): Promise<boolean> {
  try {
    await stat(storedFilePath(storageName));
    return true;
  } catch {
    return false;
  }
}
