import { NextRequest, NextResponse } from "next/server";
import { requireAnyPermission } from "@/lib/admin";
import { logAdminAction } from "@/lib/administration";
import {
  getCourseStructure,
  saveCourseStructure,
  courseExists,
} from "@/lib/course-structure";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const admin = await requireAnyPermission(request, [
    "manageCourses",
    "manageCourseContent",
  ]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const slug = request.nextUrl.searchParams.get("slug");
  if (!slug || !slug.trim()) {
    return NextResponse.json({ error: "Missing course slug." }, { status: 400 });
  }
  if (!(await courseExists(slug))) {
    return NextResponse.json({ error: "Course not found." }, { status: 404 });
  }
  const structure = await getCourseStructure(slug);
  return NextResponse.json(
    { structure },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Replace the complete structure for one course. Body: { slug, layers } */
export async function PUT(request: NextRequest) {
  const admin = await requireAnyPermission(request, [
    "manageCourses",
    "manageCourseContent",
  ]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.slug !== "string" || !body.slug.trim()) {
    return NextResponse.json({ error: "Missing course slug." }, { status: 400 });
  }
  try {
    const structure = await saveCourseStructure(body.slug, { layers: body.layers });
    await logAdminAction(admin, "course.structure.save", `slug=${body.slug}`, request);
    return NextResponse.json({ structure });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save course structure.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  return PUT(request);
}
