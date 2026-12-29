import { exec, query, withTransaction } from "@/lib/mysql";
import {
  isStructureContentType,
  normalizeCourseStructurePayload,
  makeStructureId,
  optionExamId,
  optionClassId,
  optionMaterialId,
  optionResourceUrl,
  structureContentTypeLabel,
  type CourseStructureDraft,
  type CourseStructurePayload,
  type StructureContentRef,
  type StructureContentType,
  type StructureOptionNode,
  type StudentCourseStructure,
  type StudentStructureOption,
} from "@/lib/course-structure-shared";

let schemaReady = false;

async function ensureStructureSchema(): Promise<void> {
  if (schemaReady) return;
  await exec(`CREATE TABLE IF NOT EXISTS course_layers (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    course_slug VARCHAR(191) NOT NULL,
    name VARCHAR(191) NOT NULL,
    heading VARCHAR(191) NOT NULL,
    position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_course_layers_course (course_slug, position)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await exec(`CREATE TABLE IF NOT EXISTS course_layer_options (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    course_slug VARCHAR(191) NOT NULL,
    layer_id VARCHAR(64) NOT NULL,
    parent_option_id VARCHAR(64) NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    option_type ENUM('layer','content') NOT NULL DEFAULT 'layer',
    content_type VARCHAR(32) NULL,
    content_ref JSON NULL,
    position INT NOT NULL DEFAULT 0,
    is_published TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_clo_course (course_slug),
    KEY idx_clo_layer (layer_id, position),
    KEY idx_clo_parent (parent_option_id, position),
    KEY idx_clo_course_parent (course_slug, parent_option_id, position)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  schemaReady = true;
}

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SAFE_URL = /^(https?:\/\/|\/)/i;

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanUrl(value: unknown): string | undefined {
  const url = cleanText(value, 1024);
  return url && SAFE_URL.test(url) ? url : undefined;
}

function sanitizeRef(raw: StructureContentRef | null, contentType: StructureContentType | null): StructureContentRef | null {
  if (!raw || typeof raw !== "object") return null;
  const out: StructureContentRef = {};
  const examId = cleanText(raw.examId, 64);
  const classId = cleanText(raw.classId, 64);
  const materialId = cleanText(raw.materialId, 64);
  const url = cleanUrl(raw.url);
  const fileUrl = cleanUrl(raw.fileUrl);
  const videoUrl = cleanUrl(raw.videoUrl);
  if (examId) out.examId = examId;
  if (classId) out.classId = classId;
  if (materialId) out.materialId = materialId;
  if (url) out.url = url;
  if (fileUrl) out.fileUrl = fileUrl;
  if (videoUrl) out.videoUrl = videoUrl;
  if (contentType === "exam" && !out.examId && !out.url) {
    throw new Error("Exam content needs an Exam ID.");
  }
  if (
    contentType &&
    contentType !== "exam" &&
    !out.url &&
    !out.fileUrl &&
    !out.videoUrl &&
    !out.classId &&
    !out.materialId
  ) {
    // URL-based content without a link is allowed while drafting, but the
    // student will see an "unavailable" state; keep no hard failure here.
  }
  return Object.keys(out).length > 0 ? out : {};
}

function validateOptions(
  options: StructureOptionNode[],
  depth: number,
  layerCount: number,
  seenIds: Set<string>,
  counter: { n: number },
): void {
  if (depth >= layerCount && options.length > 0) {
    throw new Error("Options exist below the last layer.");
  }
  for (const option of options) {
    counter.n += 1;
    if (counter.n > 2000) throw new Error("Too many options — limit is 2000 per course.");
    if (!option.title || !option.title.trim()) throw new Error("Every option needs a title.");
    if (option.optionType !== "layer" && option.optionType !== "content") {
      throw new Error(`Invalid option type for “${option.title}”.`);
    }
    if (option.optionType === "content") {
      if (!option.contentType || !isStructureContentType(option.contentType)) {
        throw new Error(`Choose a valid content type for “${option.title}”.`);
      }
    }
    let id = option.id;
    if (!SAFE_ID.test(id) || seenIds.has(id)) {
      id = makeStructureId("opt");
      while (seenIds.has(id)) id = makeStructureId("opt");
    }
    option.id = id;
    seenIds.add(id);
    if (option.children.length > 0) {
      if (option.optionType === "content") {
        throw new Error(`“${option.title}” is learning content and cannot have child options.`);
      }
      validateOptions(option.children, depth + 1, layerCount, seenIds, counter);
    }
  }
}

/** Validate & normalize a structure payload. Throws on invalid input. */
export function validateCourseStructure(raw: unknown): CourseStructureDraft {
  const input = (raw && typeof raw === "object" ? raw : null) as
    | CourseStructurePayload
    | null;
  if (!input) throw new Error("Structure payload is required.");
  if (!Array.isArray(input.layers) || input.layers.length === 0) {
    throw new Error("At least one layer is required.");
  }
  if (input.layers.length > 50) throw new Error("Maximum 50 layers allowed.");
  if (!Array.isArray(input.options)) throw new Error("Options must be an array.");

  const normalized = normalizeCourseStructurePayload(input, input.layers.length);
  const layerIds = new Set<string>();
  normalized.layers = normalized.layers.map((layer, index) => {
    if (!layer.name.trim()) throw new Error(`Layer ${index + 1} needs a name.`);
    if (!layer.heading.trim()) throw new Error(`Layer ${index + 1} needs a display heading.`);
    let id = layer.id;
    if (!SAFE_ID.test(id) || layerIds.has(id)) {
      id = makeStructureId("layer");
      while (layerIds.has(id)) id = makeStructureId("layer");
    }
    layerIds.add(id);
    return { ...layer, id };
  });
  const seenOptionIds = new Set<string>();
  validateOptions(normalized.options, 0, normalized.layers.length, seenOptionIds, { n: 0 });
  const sanitizeOptions = (options: StructureOptionNode[]): StructureOptionNode[] =>
    options.map((option) => ({
      ...option,
      description: option.description.slice(0, 4000),
      contentRef:
        option.optionType === "content"
          ? sanitizeRef(option.contentRef, option.contentType)
          : null,
      children:
        option.optionType === "layer" ? sanitizeOptions(option.children) : [],
    }));
  normalized.options = sanitizeOptions(normalized.options);
  return normalized;
}

export async function courseExists(slug: string): Promise<boolean> {
  try {
    const rows = await query<{ slug: string }[]>(
      "SELECT slug FROM catalog_courses WHERE slug = ? LIMIT 1",
      [slug],
    );
    return rows.length > 0;
  } catch {
    return false;
  }
}

/** Persist (replace) the complete dynamic structure of one course. */
export async function saveCourseStructure(
  courseSlug: string,
  raw: unknown,
): Promise<CourseStructureDraft> {
  await ensureStructureSchema();
  const slug = cleanText(courseSlug, 191);
  if (!/^[a-z0-9-]{2,191}$/.test(slug)) throw new Error("Invalid course slug.");
  if (!(await courseExists(slug))) throw new Error("Course not found.");
  const structure = validateCourseStructure(raw);

  await withTransaction(async (conn) => {
    await conn.query("DELETE FROM course_layer_options WHERE course_slug = ?", [slug]);
    await conn.query("DELETE FROM course_layers WHERE course_slug = ?", [slug]);
    for (let i = 0; i < structure.layers.length; i += 1) {
      const layer = structure.layers[i];
      await conn.query(
        `INSERT INTO course_layers (id, course_slug, name, heading, position)
         VALUES (?, ?, ?, ?, ?)`,
        [layer.id, slug, layer.name, layer.heading, i],
      );
    }
    const insertTree = async (
      options: StructureOptionNode[],
      depth: number,
      parentId: string | null,
    ): Promise<void> => {
      const layer = structure.layers[depth];
      for (let i = 0; i < options.length; i += 1) {
        const option = options[i];
        const ref = option.optionType === "content" ? option.contentRef : null;
        await conn.query(
          `INSERT INTO course_layer_options
             (id, course_slug, layer_id, parent_option_id, title, description,
              option_type, content_type, content_ref, position, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            option.id,
            slug,
            layer.id,
            parentId,
            option.title,
            option.description || null,
            option.optionType,
            option.optionType === "content" ? option.contentType : null,
            ref ? JSON.stringify(ref) : null,
            i,
            option.isPublished ? 1 : 0,
          ],
        );
        if (option.optionType === "layer" && option.children.length > 0) {
          await insertTree(option.children, depth + 1, option.id);
        }
      }
    };
    await insertTree(structure.options, 0, null);
  });
  return structure;
}

type OptionNodeRow = {
  id: string;
  course_slug: string;
  layer_id: string;
  parent_option_id: string | null;
  title: string;
  description: string | null;
  option_type: string;
  content_type: string | null;
  content_ref: unknown;
  position: number;
  is_published: number;
};

type LayerRow = {
  id: string;
  course_slug: string;
  name: string;
  heading: string;
  position: number;
};

function parseRef(raw: unknown): StructureContentRef | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as StructureContentRef;
  if (typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as StructureContentRef) : null;
  } catch {
    return null;
  }
}

/** Read the full admin view of one course's dynamic structure. */
export async function getCourseStructure(courseSlug: string): Promise<CourseStructureDraft> {
  await ensureStructureSchema();
  const slug = cleanText(courseSlug, 191);
  const [layerRows, optionRows] = await Promise.all([
    query<LayerRow[]>(
      `SELECT id, course_slug, name, heading, position
         FROM course_layers WHERE course_slug = ?
        ORDER BY position ASC, id ASC`,
      [slug],
      { cache: false },
    ),
    query<OptionNodeRow[]>(
      `SELECT id, course_slug, layer_id, parent_option_id, title, description,
              option_type, content_type, content_ref, position, is_published
         FROM course_layer_options WHERE course_slug = ?
        ORDER BY position ASC, id ASC`,
      [slug],
      { cache: false },
    ),
  ]);
  const layers = layerRows.map((row) => ({
    id: row.id,
    name: row.name,
    heading: row.heading,
  }));
  const layerIndex = new Map(layers.map((layer, index) => [layer.id, index]));
  const nodeById = new Map<string, StructureOptionNode>();
  const rowsByParent = new Map<string, OptionNodeRow[]>();
  for (const row of optionRows) {
    const node: StructureOptionNode = {
      id: row.id,
      title: row.title,
      description: row.description ?? "",
      optionType: row.option_type === "content" ? "content" : "layer",
      contentType: isStructureContentType(row.content_type) ? row.content_type : null,
      contentRef: parseRef(row.content_ref),
      isPublished: Number(row.is_published) !== 0,
      children: [],
    };
    nodeById.set(row.id, node);
    const key = row.parent_option_id ?? "";
    const list = rowsByParent.get(key) ?? [];
    list.push(row);
    rowsByParent.set(key, list);
  }
  const build = (row: OptionNodeRow): StructureOptionNode => {
    const node = nodeById.get(row.id)!;
    const children = rowsByParent.get(row.id) ?? [];
    node.children = children
      .filter((child) => (layerIndex.get(child.layer_id) ?? 99) > (layerIndex.get(row.layer_id) ?? -1))
      .map(build);
    return node;
  };
  const roots = (rowsByParent.get("") ?? [])
    .filter((row) => layerIndex.has(row.layer_id))
    .sort((a, b) => (layerIndex.get(a.layer_id)! - layerIndex.get(b.layer_id)!) || a.position - b.position)
    .map(build);
  return { layers, options: roots };
}

/** Student-safe published structure (no content refs / unpublished nodes). */
export async function getPublishedCourseStructure(
  courseSlug: string,
): Promise<StudentCourseStructure> {
  const full = await getCourseStructure(courseSlug);
  const strip = (options: StructureOptionNode[]): StudentStructureOption[] =>
    options
      .filter((option) => option.isPublished)
      .map((option) => ({
        id: option.id,
        title: option.title,
        description: option.description,
        optionType: option.optionType,
        contentType: option.contentType,
        children:
          option.optionType === "layer" ? strip(option.children) : [],
      }));
  return {
    layers: full.layers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      heading: layer.heading,
    })),
    options: strip(full.options),
  };
}

export type ResolvedOptionContent = {
  id: string;
  title: string;
  description: string;
  contentType: StructureContentType;
  contentTypeLabel: string;
  kind: "video" | "pdf" | "link" | "exam";
  url: string | null;
  videoUrl: string | null;
  noteUrl: string | null;
  examId: string | null;
  message: string | null;
};

function isHttpOrRelative(url: string | undefined | null): url is string {
  return Boolean(url && SAFE_URL.test(url));
}

/**
 * Resolve the learning content attached to one option.
 * Enrollment/access checks are done by the calling API route.
 */
export async function getStructureOptionContent(
  courseSlug: string,
  optionId: string,
): Promise<ResolvedOptionContent | null> {
  await ensureStructureSchema();
  const rows = await query<OptionNodeRow[]>(
    `SELECT id, course_slug, layer_id, parent_option_id, title, description,
            option_type, content_type, content_ref, position, is_published
       FROM course_layer_options
      WHERE id = ? AND course_slug = ? AND is_published = 1
      LIMIT 1`,
    [optionId, courseSlug],
    { cache: false },
  );
  const row = rows[0];
  if (!row || row.option_type !== "content") return null;
  const contentType: StructureContentType = isStructureContentType(row.content_type)
    ? row.content_type
    : "other";
  const ref = parseRef(row.content_ref) ?? {};
  const base: ResolvedOptionContent = {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    contentType,
    contentTypeLabel: structureContentTypeLabel(contentType),
    kind: "link",
    url: null,
    videoUrl: null,
    noteUrl: null,
    examId: null,
    message: null,
  };

  if (contentType === "exam") {
    const examId = cleanText(ref.examId, 64);
    if (examId) {
      const examRows = await query<
        { id: string; title: string | null; status: string | null }[]
      >(
        "SELECT id, title, status FROM exams WHERE id = ? LIMIT 1",
        [examId],
        { cache: false },
      );
      const exam = examRows[0];
      if (!exam || (exam.status && exam.status !== "published")) {
        return { ...base, kind: "exam", message: "This exam is not available right now." };
      }
      const linked = await query<{ exam_id: string }[]>(
        "SELECT exam_id FROM exam_courses WHERE exam_id = ? AND course_id = ? LIMIT 1",
        [examId, courseSlug],
        { cache: false },
      );
      if (linked.length === 0) {
        return {
          ...base,
          kind: "exam",
          message: "This exam is not attached to this course yet.",
        };
      }
      return {
        ...base,
        title: row.title || exam.title || "Exam",
        kind: "exam",
        examId,
        url: `/dashboard/enrolled-courses/${encodeURIComponent(courseSlug)}/exams/${encodeURIComponent(examId)}`,
      };
    }
    const url = isHttpOrRelative(ref.url) ? ref.url : null;
    return { ...base, kind: "link", url };
  }

  if (contentType === "live_class" || contentType === "recorded_class") {
    const classId = cleanText(ref.classId, 64);
    if (classId) {
      const clsRows = await query<
        { id: string; title: string; video_url: string | null; note_url: string | null }[]
      >(
        "SELECT id, title, video_url, note_url FROM course_classes WHERE id = ? AND is_active = 1 LIMIT 1",
        [classId],
        { cache: false },
      );
      const cls = clsRows[0];
      if (cls) {
        return {
          ...base,
          title: row.title || cls.title,
          kind: "video",
          videoUrl: isHttpOrRelative(cls.video_url) ? cls.video_url : null,
          noteUrl: isHttpOrRelative(cls.note_url) ? cls.note_url : null,
          url: isHttpOrRelative(cls.video_url) ? cls.video_url : null,
        };
      }
    }
    const videoUrl = isHttpOrRelative(ref.videoUrl)
      ? ref.videoUrl
      : isHttpOrRelative(ref.url)
        ? ref.url
        : null;
    return {
      ...base,
      kind: videoUrl ? "video" : "link",
      videoUrl,
      url: videoUrl,
      message: videoUrl ? null : "No class link has been added for this option yet.",
    };
  }

  if (contentType === "pdf" || contentType === "slide" || contentType === "notes") {
    const materialId = cleanText(ref.materialId, 64);
    if (materialId) {
      const matRows = await query<
        { id: number | string; title: string; material_type: string; file_url: string }[]
      >(
        "SELECT id, title, material_type, file_url FROM course_materials WHERE id = ? AND is_active = 1 LIMIT 1",
        [materialId],
        { cache: false },
      );
      const material = matRows[0];
      if (material) {
        const fileUrl = isHttpOrRelative(material.file_url) ? material.file_url : null;
        const isPdf = /\.pdf(\?|$)/i.test(fileUrl ?? "") || material.material_type === "pdf";
        return {
          ...base,
          title: row.title || material.title,
          kind: isPdf ? "pdf" : "link",
          url: fileUrl,
          message: fileUrl ? null : "This material has no accessible file.",
        };
      }
    }
    const fileUrl = isHttpOrRelative(ref.fileUrl)
      ? ref.fileUrl
      : isHttpOrRelative(ref.url)
        ? ref.url
        : null;
    const isPdf = /\.pdf(\?|$)/i.test(fileUrl ?? "");
    return {
      ...base,
      kind: isPdf ? "pdf" : "link",
      url: fileUrl,
      message: fileUrl ? null : "No file or link has been added for this option yet.",
    };
  }

  if (contentType === "video") {
    const videoUrl = isHttpOrRelative(ref.videoUrl)
      ? ref.videoUrl
      : isHttpOrRelative(ref.url)
        ? ref.url
        : null;
    return {
      ...base,
      kind: videoUrl ? "video" : "link",
      videoUrl,
      url: videoUrl,
      message: videoUrl ? null : "No video link has been added for this option yet.",
    };
  }

  const url = isHttpOrRelative(ref.url)
    ? ref.url
    : isHttpOrRelative(ref.fileUrl)
      ? ref.fileUrl
      : isHttpOrRelative(ref.videoUrl)
        ? ref.videoUrl
        : null;
  return {
    ...base,
    kind: "link",
    url,
    message: url ? null : "No resource link has been added for this option yet.",
  };
}

export {
  optionExamId,
  optionClassId,
  optionMaterialId,
  optionResourceUrl,
};
