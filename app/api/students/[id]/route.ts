import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, requireStaff } from "@/lib/api";
import { getStudentDetail } from "@/lib/queries";

export async function GET(_request: Request, ctx: RouteContext<"/api/students/[id]">) {
  const auth = await requireStaff();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;

  const student = await getStudentDetail(id);
  if (!student) return errorResponse("Student not found", 404);
  return NextResponse.json({ student });
}
