import { exec, query } from "@/lib/mysql";
import { saveFile, removeFile, isLocalUpload } from "@/lib/storage";
import { unstable_cache, revalidateTag, revalidatePath } from "next/cache";

let courseCategoriesReady = false;
export const COURSE_CATEGORIES_STORAGE_DIR = "course-categories";

export type CourseCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  href: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
};

type CourseCategoryRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  href: string | null;
  image_url: string | null;
  is_active: number | boolean;
  sort_order: number;
};

/** Fallback used when the database has no categories yet. */
export const DEFAULT_COURSE_CATEGORIES: CourseCategory[] = [
  {
    id: "category-mbbs-academic",
    slug: "mbbs-academic",
    name: "MBBS Academic",
    description:
      "MBBS academic learning support — subject-wise courses, study resources and mentorship for medical students.",
    href: "/courses/mbbs-academic",
    imageUrl: null,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "category-medical",
    slug: "medical",
    name: "Medical Admission Courses",
    description:
      "Focused medical admission preparation — combined syllabus training with exam strategy for the medical entrance race.",
    href: "/courses/admission",
    imageUrl: null,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "category-hsc",
    slug: "hsc",
    name: "HSC Academic Courses",
    description:
      "Complete HSC academic preparation — every subject with batch-wise courses and board exam-focused explanations.",
    href: "/courses/academic",
    imageUrl: null,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: "category-ssc",
    slug: "ssc",
    name: "SSC Academic Courses",
    description:
      "Complete SSC academic preparation — every subject with batch-wise courses and board exam-focused explanations.",
    href: "/courses/ssc",
    imageUrl: null,
    isActive: true,
    sortOrder: 4,
  },
  {
    id: "category-varsity",
    slug: "varsity",
    name: "Varsity Admission Courses",
    description:
      "Varsity admission preparation — structured classes, practice and model tests for the university entrance exam.",
    href: "/courses/varsity",
    imageUrl: null,
    isActive: true,
    sortOrder: 5,
  },
];

const CANONICAL_DISPLAY_NAMES: Record<string, string> = {
  "mbbs-academic": "MBBS Academic",
  hsc: "HSC",
  ssc: "SSC",
  medical: "Medical Admission",
  varsity: "University Admission",
};

function categoryNameToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function canonicalDefinitionFor(category: {
  slug: string;
  name: string;
}): CourseCategory | undefined {
  const slug = category.slug.toLowerCase();
  const nameToken = categoryNameToken(category.name);
  return DEFAULT_COURSE_CATEGORIES.find(
    (definition) =>
      definition.slug === slug ||
      categoryNameToken(definition.name) === nameToken,
  );
}

/** Canonical public label while preserving the admin-managed stored names. */
export function getCourseCategoryDisplayName(category: {
  slug: string;
  name: string;
}): string {
  const definition = canonicalDefinitionFor(category);
  return definition
    ? CANONICAL_DISPLAY_NAMES[definition.slug] ?? category.name
    : category.name;
}

/** Keep the five canonical categories first in the required website order. */
export function sortCourseCategories<
  T extends { slug: string; name: string; sortOrder: number },
>(categories: T[]): T[] {
  const rank = (category: T) => {
    const definition = canonicalDefinitionFor(category);
    const index = definition
      ? DEFAULT_COURSE_CATEGORIES.findIndex((item) => item.slug === definition.slug)
      : -1;
    return index === -1 ? DEFAULT_COURSE_CATEGORIES.length : index;
  };
  return [...categories].sort(
    (a, b) => rank(a) - rank(b) || a.sortOrder - b.sortOrder,
  );
}

const ALLOWED_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"] as const;
export { ALLOWED_IMAGE_EXTENSIONS as ALLOWED_CATEGORY_IMAGE_EXTENSIONS };
export const MAX_CATEGORY_IMAGE_SIZE = 5 * 1024 * 1024;

let schemaEnsured = false;

/**
 * Bust every live-website category cache after a mutation so ON/OFF and
 * reorder apply immediately (not after the 30s / 5min cache windows):
 *  - `course-categories` tag → all `fetchActiveCourseCategories()` readers
 *    (/courses page, Footer, counts, exam catalogs)
 *  - `/api/course-categories` path → the public JSON route's static cache
 * Best-effort: a cache failure must never fail the DB write itself.
 */
function bustCategoryCache(): void {
  try {
    // Next.js 16 uses the "max" profile to bust all cache lifetimes.
    (revalidateTag as unknown as (tag: string, profile: string) => void)(
      "course-categories",
      "max",
    );
  } catch {
    // Cache backend unavailable — readers fall back to timed revalidation.
  }
  try {
    revalidatePath("/api/course-categories");
  } catch {
    // Same as above.
  }
}

export async function ensureSchema(): Promise<void> {
  if (courseCategoriesReady || schemaEnsured) return;
  await exec(
    `CREATE TABLE IF NOT EXISTS course_categories (
      id VARCHAR(191) NOT NULL PRIMARY KEY,
      slug VARCHAR(191) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      href VARCHAR(1024) NULL,
      image_url VARCHAR(1024) NULL,
      image_storage_path VARCHAR(1024) NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      sort_order INT NOT NULL DEFAULT 0,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_course_categories_slug (slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
   );
  courseCategoriesReady = true;
  schemaEnsured = true;
  try {
    await seedCanonicalCourseCategories();
  } catch {
    // Read-time canonical fallback still keeps the five categories visible.
  }
}

/**
 * Seed missing canonical categories (including MBBS Academic) and enforce the
 * canonical display order for existing rows. Existing category names, slugs,
 * images, descriptions and custom categories are preserved.
 */
async function seedCanonicalCourseCategories(): Promise<void> {
  const rows = await query<
    Array<{ id: string; slug: string; name: string; sort_order: number }>
  >(`SELECT id, slug, name, sort_order FROM course_categories`);
  const canonicalOrders: Array<{ id: string; sortOrder: number }> = [];

  for (let index = 0; index < DEFAULT_COURSE_CATEGORIES.length; index += 1) {
    const definition = DEFAULT_COURSE_CATEGORIES[index];
    const sortOrder = index + 1;
    const existing = rows.find((row) => {
      const nameToken = categoryNameToken(row.name);
      return (
        row.slug.toLowerCase() === definition.slug ||
        nameToken === categoryNameToken(definition.name)
      );
    });

    if (existing) {
      canonicalOrders.push({ id: existing.id, sortOrder });
      continue;
    }

    try {
      await exec(
        `INSERT IGNORE INTO course_categories
           (id, slug, name, description, href, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [
          definition.id,
          definition.slug,
          definition.name,
          definition.description,
          definition.href,
          sortOrder,
        ],
      );
    } catch {
      // Best effort — the read path appends any still-missing canonical row.
    }
  }

  for (const item of canonicalOrders) {
    try {
      await exec(
        `UPDATE course_categories SET sort_order = ? WHERE id = ? AND sort_order <> ?`,
        [item.sortOrder, item.id, item.sortOrder],
      );
    } catch {
      // Best effort — read-time sorting still enforces canonical order.
    }
  }
}

function rowToCategory(row: CourseCategoryRow): CourseCategory {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? null,
    href: row.href?.trim() ? row.href : `/courses/${row.slug}`,
    imageUrl: row.image_url ?? null,
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

function normalizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export function validateImageFile(file: File): string | null {
  const extension = file.name.includes(".")
    ? `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`
    : "";
  if (!(ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(extension as never)) {
    return "Unsupported image type. Use PNG, JPG, WebP, GIF or SVG.";
  }
  if (file.size > MAX_CATEGORY_IMAGE_SIZE) {
    return "Image must be 5 MB or smaller.";
  }
  return null;
}

async function deleteCategoryImage(storagePath: string | null | undefined): Promise<void> {
  if (typeof storagePath !== "string" || storagePath.length === 0) return;
  if (!isLocalUpload(storagePath)) return;
  try {
    await removeFile(storagePath);
  } catch {
    // Best-effort cleanup.
  }
}

/** All categories (including inactive), ordered — used by the Admin Panel. */
export async function fetchAllCourseCategories(): Promise<CourseCategory[]> {
  try {
    await ensureSchema();
    const rows = await query<CourseCategoryRow[]>(
      `SELECT id, slug, name, description, href, image_url, is_active, sort_order
       FROM course_categories ORDER BY sort_order ASC, created_at ASC`,
    );
    return sortCourseCategories(rows.map(rowToCategory));
  } catch {
    return [];
  }
}

/** Active categories in order — used by the live website and course system. */
export const fetchActiveCourseCategories = unstable_cache(async (): Promise<CourseCategory[]> => {
  try {
    await ensureSchema();
    const rows = await query<CourseCategoryRow[]>(
      `SELECT id, slug, name, description, href, image_url, is_active, sort_order
       FROM course_categories ORDER BY sort_order ASC, created_at ASC`,
    );
    if (rows.length === 0) return DEFAULT_COURSE_CATEGORIES;
    const mapped = rows.map(rowToCategory);
    // Canonical categories must always be visible on the website. Legacy
    // seeds may only contain a subset — append any canonical category that
    // has NO row at all (explicitly disabled rows stay hidden).
    const missingDefaults = DEFAULT_COURSE_CATEGORIES.filter(
      (fallback) =>
        !mapped.some(
          (category) =>
            canonicalDefinitionFor(category)?.slug === fallback.slug,
        ),
    );
    return sortCourseCategories([...mapped, ...missingDefaults]).filter(
      (category) => category.isActive,
    );
  } catch {
    return DEFAULT_COURSE_CATEGORIES;
  }
}, ['activeCourseCategories', 'v3'], { revalidate: 600, tags: ['course-categories'] });

export async function createCourseCategory(input: {
  name: string;
  slug?: string | null;
  description?: string | null;
  href?: string | null;
}): Promise<CourseCategory[]> {
  await ensureSchema();

  const name = input.name.trim();
  if (name.length === 0 || name.length > 255) {
    throw new Error("Category name is required and must be under 255 characters.");
  }

  let slug = normalizeSlug(input.slug?.trim() || name);
  if (slug.length === 0) slug = `category-${Date.now()}`;

  const existing = await query<{ slug: string }[]>(
    "SELECT slug FROM course_categories WHERE slug = ? LIMIT 1",
    [slug],
  );
  if (existing.length > 0) {
    throw new Error(`A category with slug "${slug}" already exists.`);
  }

  const maxRow = await query<{ next_order: number }[]>(
    "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM course_categories",
  );
  const sortOrder = Number(maxRow[0]?.next_order ?? 1);

  await exec(
    `INSERT INTO course_categories (id, slug, name, description, href, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    [
      `category-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      slug,
      name,
      input.description?.trim() || null,
      input.href?.trim() || null,
      sortOrder,
    ],
  );
  bustCategoryCache();

  return fetchAllCourseCategories();
}

export type CategoryPatch = {
  name?: string;
  slug?: string;
  description?: string | null;
  href?: string | null;
  isActive?: boolean;
};

export async function updateCourseCategory(
  id: string,
  patch: CategoryPatch,
): Promise<CourseCategory[]> {
  await ensureSchema();

  const sets: string[] = [];
  const values: unknown[] = [];

  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (name.length === 0 || name.length > 255) {
      throw new Error("Category name is required and must be under 255 characters.");
    }
    sets.push("name = ?");
    values.push(name);
  }
  if (patch.slug !== undefined) {
    const slug = normalizeSlug(patch.slug);
    if (slug.length === 0) {
      throw new Error("Slug must contain at least one letter or number.");
    }
    const clash = await query<{ id: string }[]>(
      "SELECT id FROM course_categories WHERE slug = ? AND id != ? LIMIT 1",
      [slug, id],
    );
    if (clash.length > 0) {
      throw new Error(`A category with slug "${slug}" already exists.`);
    }
    sets.push("slug = ?");
    values.push(slug);
  }
  if (patch.description !== undefined) {
    sets.push("description = ?");
    values.push(patch.description?.trim() || null);
  }
  if (patch.href !== undefined) {
    sets.push("href = ?");
    values.push(patch.href?.trim() || null);
  }
  if (patch.isActive !== undefined) {
    sets.push("is_active = ?");
    values.push(patch.isActive ? 1 : 0);
  }

  if (sets.length > 0) {
    values.push(id);
    await exec(`UPDATE course_categories SET ${sets.join(", ")} WHERE id = ?`, values);
    bustCategoryCache();
  }

  return fetchAllCourseCategories();
}

/** Replace (or set) a category's image; pass file=null to remove it. */
export async function setCourseCategoryImage(
  id: string,
  file: File | null,
): Promise<CourseCategory[]> {
  await ensureSchema();

  const rows = await query<{ image_storage_path: string | null; image_url: string | null }[]>(
    "SELECT image_storage_path, image_url FROM course_categories WHERE id = ? LIMIT 1",
    [id],
  );
  if (rows.length === 0) {
    throw new Error("Category not found.");
  }
  const previousPath = rows[0].image_storage_path ?? rows[0].image_url;

  if (!file) {
    await exec(
      "UPDATE course_categories SET image_url = NULL, image_storage_path = NULL WHERE id = ?",
      [id],
    );
    await deleteCategoryImage(previousPath);
    bustCategoryCache();
    return fetchAllCourseCategories();
  }

  const fileError = validateImageFile(file);
  if (fileError) {
    throw new Error(fileError);
  }

  const extension = file.name.includes(".")
    ? `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`
    : ".png";
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extension}`;
  const url = await saveFile(
    COURSE_CATEGORIES_STORAGE_DIR,
    fileName,
    await file.arrayBuffer(),
  );

  await exec(
    "UPDATE course_categories SET image_url = ?, image_storage_path = ? WHERE id = ?",
    [url, url, id],
  );
  await deleteCategoryImage(previousPath);
  bustCategoryCache();
  return fetchAllCourseCategories();
}

export async function reorderCourseCategories(orderedIds: string[]): Promise<CourseCategory[]> {
  await ensureSchema();
  for (let index = 0; index < orderedIds.length; index += 1) {
    await exec("UPDATE course_categories SET sort_order = ? WHERE id = ?", [
      index + 1,
      orderedIds[index],
    ]);
  }
  // Display order only — no other data is touched.
  bustCategoryCache();
  return fetchAllCourseCategories();
}

export async function deleteCourseCategory(id: string): Promise<CourseCategory[]> {
  await ensureSchema();
  const rows = await query<{ image_storage_path: string | null; image_url: string | null }[]>(
    "SELECT image_storage_path, image_url FROM course_categories WHERE id = ? LIMIT 1",
    [id],
  );
  await exec("DELETE FROM course_categories WHERE id = ?", [id]);
  if (rows[0]) {
    await deleteCategoryImage(rows[0].image_storage_path ?? rows[0].image_url);
  }
  bustCategoryCache();
  return fetchAllCourseCategories();
}
