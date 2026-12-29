// Dynamic Layer-Based Course Structure — shared types & pure helpers.
// Client-safe: no server/database imports so both the admin builder and the
// student viewer can use these definitions.

export type StructureContentType =
  | "live_class"
  | "recorded_class"
  | "exam"
  | "pdf"
  | "notes"
  | "video"
  | "slide"
  | "link"
  | "other";

export const STRUCTURE_CONTENT_TYPES: Array<{
  value: StructureContentType;
  label: string;
  description: string;
}> = [
  { value: "live_class", label: "Live Class", description: "Live class link or meeting URL" },
  { value: "recorded_class", label: "Recorded Class", description: "Recorded class video URL or existing class" },
  { value: "exam", label: "Exam", description: "Existing exam from Exam Control" },
  { value: "pdf", label: "PDF", description: "PDF file or existing material" },
  { value: "notes", label: "Notes", description: "Study notes file or URL" },
  { value: "video", label: "Video", description: "Video URL (YouTube or direct file)" },
  { value: "slide", label: "Slide", description: "Presentation/slide file" },
  { value: "link", label: "Link", description: "Any external learning resource" },
  { value: "other", label: "Other", description: "Other learning resource" },
];

export function isStructureContentType(value: unknown): value is StructureContentType {
  return STRUCTURE_CONTENT_TYPES.some((item) => item.value === value);
}

export function structureContentTypeLabel(value: string | null | undefined): string {
  return (
    STRUCTURE_CONTENT_TYPES.find((item) => item.value === value)?.label ??
    "Learning Content"
  );
}

export type StructureContentRef = {
  examId?: string;
  classId?: string;
  materialId?: string;
  url?: string;
  fileUrl?: string;
  videoUrl?: string;
};

export type StructureOptionNode = {
  id: string;
  title: string;
  description: string;
  optionType: "layer" | "content";
  contentType: StructureContentType | null;
  contentRef: StructureContentRef | null;
  isPublished: boolean;
  children: StructureOptionNode[];
};

export type StructureLayer = {
  id: string;
  name: string;
  heading: string;
};

export type CourseStructureDraft = {
  layers: StructureLayer[];
  options: StructureOptionNode[];
};

export type CourseStructurePayload = CourseStructureDraft & {
  courseSlug?: string;
};

export function makeStructureId(prefix: "layer" | "opt"): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // ignore
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createStructureLayer(index: number, name?: string, heading?: string): StructureLayer {
  return {
    id: makeStructureId("layer"),
    name: name?.trim() || `Layer ${index + 1}`,
    heading: heading?.trim() || `Select ${`Layer ${index + 1}`}`,
  };
}

export function createStructureOption(depth: number, layerCount: number): StructureOptionNode {
  const isLast = depth >= Math.max(0, layerCount - 1);
  return {
    id: makeStructureId("opt"),
    title: "New Option",
    description: "",
    optionType: isLast ? "content" : "layer",
    contentType: isLast ? "pdf" : null,
    contentRef: isLast ? {} : null,
    isPublished: true,
    children: [],
  };
}

export function emptyCourseStructure(layerCount = 1): CourseStructureDraft {
  const count = Math.max(1, Math.min(50, Math.floor(layerCount) || 1));
  return {
    layers: Array.from({ length: count }, (_, i) => createStructureLayer(i)),
    options: [],
  };
}

/** Recursively drop option nodes deeper than the available layer count. */
export function pruneOptionsToDepth(
  options: StructureOptionNode[],
  maxDepth: number,
  depth = 0,
): StructureOptionNode[] {
  if (depth > maxDepth) return [];
  const isLast = depth === maxDepth;
  return options.map((option) => {
    const children = isLast
      ? []
      : pruneOptionsToDepth(option.children ?? [], maxDepth, depth + 1);
    let optionType = option.optionType;
    let contentType = option.contentType;
    let contentRef = option.contentRef;
    if (isLast && optionType === "layer") {
      optionType = "content";
      contentType = contentType ?? "pdf";
      contentRef = contentRef ?? {};
    } else if (!isLast && optionType === "content") {
      // Keep content options as terminal content — they may coexist with
      // layer options at a non-last layer (an option can open content
      // instead of another layer).
    }
    return { ...option, optionType, contentType, contentRef, children };
  });
}

/** Change the number of layers while preserving existing configuration. */
export function resizeCourseStructure(
  draft: CourseStructureDraft,
  layerCount: number,
): CourseStructureDraft {
  const count = Math.max(1, Math.min(50, Math.floor(layerCount) || 1));
  const layers = [...draft.layers];
  for (let i = layers.length; i < count; i += 1) {
    layers.push(createStructureLayer(i));
  }
  if (layers.length > count) layers.length = count;
  return {
    layers,
    options: pruneOptionsToDepth(draft.options, count - 1),
  };
}

export function countOptionsDeep(options: StructureOptionNode[]): number {
  return options.reduce(
    (sum, option) => sum + 1 + countOptionsDeep(option.children ?? []),
    0,
  );
}

/** Normalize arbitrary persisted/JSON data into a safe option tree. */
export function normalizeOptionNode(raw: unknown, depth: number, layerCount: number): StructureOptionNode | null {
  if (!raw || typeof raw !== "object") return null;
  const input = raw as Record<string, unknown>;
  const id = typeof input.id === "string" && input.id.trim() ? input.id.trim().slice(0, 64) : makeStructureId("opt");
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 255) : "";
  const description = typeof input.description === "string" ? input.description.slice(0, 4000) : "";
  const rawType = input.optionType ?? input.option_type;
  const optionType: "layer" | "content" = rawType === "content" ? "content" : "layer";
  const rawContentType = input.contentType ?? input.content_type;
  const contentType = isStructureContentType(rawContentType) ? rawContentType : null;
  const refRaw = input.contentRef ?? input.content_ref;
  const contentRef =
    refRaw && typeof refRaw === "object" && !Array.isArray(refRaw)
      ? (refRaw as StructureContentRef)
      : null;
  const childrenRaw = input.children;
  const children = Array.isArray(childrenRaw) && depth < layerCount - 1
    ? childrenRaw
        .map((child) => normalizeOptionNode(child, depth + 1, layerCount))
        .filter((child): child is StructureOptionNode => Boolean(child))
    : [];
  return {
    id,
    title: title || "Untitled",
    description,
    optionType,
    contentType: optionType === "content" ? contentType ?? "pdf" : contentType,
    contentRef,
    isPublished: input.isPublished === false || input.is_published === 0 ? false : true,
    children,
  };
}

export function normalizeCourseStructurePayload(
  raw: unknown,
  fallbackLayerCount = 1,
): CourseStructureDraft {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const layersRaw = Array.isArray(input.layers) ? input.layers : [];
  let layers: StructureLayer[] = layersRaw
    .filter((layer): layer is Record<string, unknown> => Boolean(layer) && typeof layer === "object")
    .map((layer, index) => ({
      id:
        typeof layer.id === "string" && layer.id.trim()
          ? layer.id.trim().slice(0, 64)
          : makeStructureId("layer"),
      name: typeof layer.name === "string" && layer.name.trim() ? layer.name.trim().slice(0, 191) : `Layer ${index + 1}`,
      heading:
        typeof layer.heading === "string" && layer.heading.trim()
          ? layer.heading.trim().slice(0, 191)
          : `Select Layer ${index + 1}`,
    }));
  if (layers.length === 0) layers = emptyCourseStructure(fallbackLayerCount).layers;
  if (layers.length > 50) layers = layers.slice(0, 50);
  const optionsRaw = Array.isArray(input.options) ? input.options : [];
  const options = optionsRaw
    .map((option) => normalizeOptionNode(option, 0, layers.length))
    .filter((option): option is StructureOptionNode => Boolean(option));
  return { layers, options: pruneOptionsToDepth(options, layers.length - 1) };
}

/** True when a structure option points to an existing exam. */
export function optionExamId(option: StructureOptionNode): string | null {
  const id = option.contentRef?.examId;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

export function optionClassId(option: StructureOptionNode): string | null {
  const id = option.contentRef?.classId;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

export function optionMaterialId(option: StructureOptionNode): string | null {
  const id = option.contentRef?.materialId;
  return typeof id === "string" && id.trim() ? id.trim() : null;
}

export function optionResourceUrl(option: StructureOptionNode): string | null {
  const ref = option.contentRef;
  if (!ref) return null;
  const candidate =
    ref.fileUrl || ref.videoUrl || ref.url || "";
  return typeof candidate === "string" && candidate.trim() ? candidate.trim() : null;
}

export function isCourseStructureLayout(layout: string | null | undefined): boolean {
  return String(layout ?? "").trim().toLowerCase() === "dynamic";
}


export type StudentStructureLayer = {
  id: string;
  name: string;
  heading: string;
};

export type StudentStructureOption = {
  id: string;
  title: string;
  description: string;
  optionType: "layer" | "content";
  contentType: StructureContentType | null;
  children: StudentStructureOption[];
};

export type StudentCourseStructure = {
  layers: StudentStructureLayer[];
  options: StudentStructureOption[];
};
