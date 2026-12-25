import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/admin";
import { logAdminAction } from "@/lib/administration";
import {
  fetchSuccessGallery,
  saveSuccessGalleryImage,
  deleteSuccessGalleryImage,
  reorderSuccessGallery,
} from "@/lib/content-admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const admin = await requirePermission(request, "manageContent");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const images = await fetchSuccessGallery();
  return NextResponse.json(
    { images },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const admin = await requirePermission(request, "manageContent");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  try {
    const images = await saveSuccessGalleryImage(body);
    await logAdminAction(
      admin,
      body.image ? "success-gallery.upload" : "success-gallery.save",
      String(body.title ?? body.id ?? ""),
      request,
    );
    return NextResponse.json({ images });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save the image.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  const admin = await requirePermission(request, "manageContent");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { order?: unknown } | null;
  if (!body || !Array.isArray(body.order)) {
    return NextResponse.json({ error: "Missing image order." }, { status: 400 });
  }
  try {
    const images = await reorderSuccessGallery(body.order as string[]);
    await logAdminAction(
      admin,
      "success-gallery.reorder",
      `${body.order.length} items`,
      request,
    );
    return NextResponse.json({ images });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reorder images.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await requirePermission(request, "manageContent");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof body?.id !== "string" || !body.id) {
    return NextResponse.json({ error: "Missing image id." }, { status: 400 });
  }
  await deleteSuccessGalleryImage(body.id);
  await logAdminAction(admin, "success-gallery.delete", body.id, request);
  const images = await fetchSuccessGallery();
  return NextResponse.json({ images });
}
