import { NextRequest, NextResponse } from "next/server";
import { getFirebaseUser } from "@/lib/auth-api";
import { hasActiveEnrollment } from "@/lib/my-learning";
import { getStructureOptionContent } from "@/lib/course-structure";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string; optionId: string }> },
) {
  const user = await getFirebaseUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const { slug, optionId } = await context.params;
  const enrolled = await hasActiveEnrollment(user.uid, slug);
  if (!enrolled) {
    return NextResponse.json(
      { error: "You are not enrolled in this course." },
      { status: 403 },
    );
  }
  try {
    const content = await getStructureOptionContent(slug, optionId);
    if (!content) {
      return NextResponse.json({ error: "Content not found." }, { status: 404 });
    }
    return NextResponse.json(
      { content },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(`[api/my/courses/${slug}/structure/${optionId}] failed:`, error);
    return NextResponse.json(
      { error: "Could not load this content." },
      { status: 500 },
    );
  }
}
