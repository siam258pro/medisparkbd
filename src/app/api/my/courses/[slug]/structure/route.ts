import { NextRequest, NextResponse } from "next/server";
import { getFirebaseUser } from "@/lib/auth-api";
import { hasActiveEnrollment } from "@/lib/my-learning";
import { getPublishedCourseStructure } from "@/lib/course-structure";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const user = await getFirebaseUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const { slug } = await context.params;
  const enrolled = await hasActiveEnrollment(user.uid, slug);
  if (!enrolled) {
    return NextResponse.json(
      { error: "You are not enrolled in this course." },
      { status: 403 },
    );
  }
  try {
    const structure = await getPublishedCourseStructure(slug);
    return NextResponse.json(
      { structure },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(`[api/my/courses/${slug}/structure] failed:`, error);
    return NextResponse.json(
      { error: "Could not load the course content." },
      { status: 500 },
    );
  }
}
