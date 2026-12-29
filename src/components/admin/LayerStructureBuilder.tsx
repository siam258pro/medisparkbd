"use client";

import { useState } from "react";
import {
  STRUCTURE_CONTENT_TYPES,
  createStructureLayer,
  createStructureOption,
  makeStructureId,
  resizeCourseStructure,
  structureContentTypeLabel,
  type CourseStructureDraft,
  type StructureContentRef,
  type StructureContentType,
  type StructureOptionNode,
} from "@/lib/course-structure-shared";
import {
  inputClass,
  labelClass,
  buttonPrimaryClass,
  buttonSecondaryClass,
  buttonDangerClass,
} from "@/components/admin/admin-ui";

type Props = {
  value: CourseStructureDraft;
  onChange: (next: CourseStructureDraft) => void;
  disabled?: boolean;
};

function updateAtPath(
  options: StructureOptionNode[],
  path: number[],
  updater: (node: StructureOptionNode) => StructureOptionNode,
): StructureOptionNode[] {
  if (path.length === 0) return options;
  const [index, ...rest] = path;
  return options.map((option, i) => {
    if (i !== index) return option;
    if (rest.length === 0) return updater(option);
    return {
      ...option,
      children: updateAtPath(option.children, rest, updater),
    };
  });
}

function removeAtPath(options: StructureOptionNode[], path: number[]): StructureOptionNode[] {
  if (path.length === 0) return options;
  const [index, ...rest] = path;
  if (rest.length === 0) return options.filter((_, i) => i !== index);
  return options.map((option, i) =>
    i === index ? { ...option, children: removeAtPath(option.children, rest) } : option,
  );
}

function reorderSiblings(
  options: StructureOptionNode[],
  parentPath: number[],
  from: number,
  to: number,
): StructureOptionNode[] {
  if (from === to) return options;
  if (parentPath.length === 0) {
    const next = [...options];
    const [item] = next.splice(from, 1);
    if (!item) return options;
    next.splice(to, 0, item);
    return next;
  }
  const [index, ...rest] = parentPath;
  return options.map((option, i) =>
    i === index
      ? { ...option, children: reorderSiblings(option.children, rest, from, to) }
      : option,
  );
}

function getAtPath(options: StructureOptionNode[], path: number[]): StructureOptionNode | null {
  let current: StructureOptionNode | null = null;
  let list = options;
  for (const index of path) {
    current = list[index] ?? null;
    if (!current) return null;
    list = current.children;
  }
  return current;
}

function updateRef(
  node: StructureOptionNode,
  patch: Partial<StructureContentRef>,
): StructureOptionNode {
  return { ...node, contentRef: { ...(node.contentRef ?? {}), ...patch } };
}

export default function LayerStructureBuilder({ value, onChange, disabled }: Props) {
  const [customCount, setCustomCount] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dragOption, setDragOption] = useState<{
    parentPath: number[];
    index: number;
  } | null>(null);
  const [dragLayer, setDragLayer] = useState<number | null>(null);
  const [collapsedOptions, setCollapsedOptions] = useState<Set<string>>(new Set());

  const layers = value.layers;
  const options = value.options;

  const setLayers = (nextLayers: CourseStructureDraft["layers"]) => {
    onChange({ layers: nextLayers, options });
  };
  const setOptions = (nextOptions: StructureOptionNode[]) => {
    onChange({ layers, options: nextOptions });
  };

  const applyLayerCount = (count: number) => {
    const safe = Math.max(1, Math.min(50, Math.floor(count) || 1));
    if (safe === layers.length) return;
    if (safe < layers.length && options.length > 0) {
      const ok = window.confirm(
        `Reduce to ${safe} layer${safe === 1 ? "" : "s"}? Options deeper than layer ${safe} will be removed.`,
      );
      if (!ok) return;
    }
    onChange(resizeCourseStructure(value, safe));
  };

  const moveLayer = (from: number, to: number) => {
    if (to < 0 || to >= layers.length || from === to) return;
    const next = [...layers];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    setLayers(next);
  };

  const removeLayer = (index: number) => {
    if (layers.length <= 1) return;
    const ok = window.confirm(
      `Remove “${layers[index]?.name || `Layer ${index + 1}`}”?\n\nOptions at this layer and below will be removed.`,
    );
    if (!ok) return;
    const nextLayers = layers.filter((_, i) => i !== index);
    const nested = depthOptions(options, index);
    if (nested) {
      onChange({ layers: nextLayers, options: nested });
    } else {
      onChange({ layers: nextLayers, options });
    }
  };

  /** Keep options above removedDepth only (drop depth >= removedDepth). */
  function depthOptions(list: StructureOptionNode[], removedDepth: number): StructureOptionNode[] {
    const walk = (items: StructureOptionNode[], depth: number): StructureOptionNode[] =>
      depth >= removedDepth
        ? []
        : items.map((item) => ({ ...item, children: walk(item.children, depth + 1) }));
    return walk(list, 0);
  }

  const addRootOption = () => {
    setOptions([...options, createStructureOption(0, layers.length)]);
  };

  const patchNode = (path: number[], updater: (node: StructureOptionNode) => StructureOptionNode) => {
    setOptions(updateAtPath(options, path, updater));
  };

  const addChild = (path: number[], depth: number) => {
    if (depth + 1 >= layers.length) return;
    patchNode(path, (node) => ({
      ...node,
      children: [...node.children, createStructureOption(depth + 1, layers.length)],
    }));
  };

  const removeOption = (path: number[]) => {
    const node = getAtPath(options, path);
    if (!node) return;
    if (node.children.length > 0) {
      const ok = window.confirm(`Delete “${node.title}” and all of its child options?`);
      if (!ok) return;
    }
    setOptions(removeAtPath(options, path));
  };

  const moveOption = (parentPath: number[], index: number, delta: number) => {
    const siblings = siblingsAt(options, parentPath);
    const target = index + delta;
    if (target < 0 || target >= siblings.length) return;
    setOptions(reorderSiblings(options, parentPath, index, target));
  };

  function siblingsAt(list: StructureOptionNode[], parentPath: number[]): StructureOptionNode[] {
    let current = list;
    for (const piece of parentPath) {
      const node = current[piece];
      if (!node) return [];
      current = node.children;
    }
    return current;
  }

  const renderOption = (
    option: StructureOptionNode,
    parentPath: number[],
    index: number,
    depth: number,
  ) => {
    const path = [...parentPath, index];
    const key = path.join(".");
    const openChildren = !collapsedOptions.has(key);
    const isLast = depth >= layers.length - 1;
    const layerLabel = layers[depth]?.name || `Layer ${depth + 1}`;
    const nextLayerLabel = layers[depth + 1]?.name || `Layer ${depth + 2}`;
    const ref = option.contentRef ?? {};
    const children = option.children ?? [];
    const update = (patch: Partial<StructureOptionNode>) =>
      patchNode(path, (node) => ({ ...node, ...patch }));
    const contentType = option.contentType ?? "pdf";

    return (
      <li key={option.id} className="rounded-xl border border-ink/10 bg-dark-900/60 p-3">
        <div
          draggable={!disabled}
          onDragStart={(event) => {
            if (disabled) return;
            event.stopPropagation();
            setDragOption({ parentPath, index });
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", key);
          }}
          onDragOver={(event) => {
            if (dragOption) event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!dragOption) return;
            if (dragOption.parentPath.join(".") === parentPath.join(".") && dragOption.index !== index) {
              setOptions(reorderSiblings(options, parentPath, dragOption.index, index));
            }
            setDragOption(null);
          }}
          onDragEnd={() => setDragOption(null)}
          className="flex flex-wrap items-center gap-2"
        >
          <span
            className="cursor-grab select-none rounded-md border border-ink/10 bg-ink/5 px-2 py-1 text-[11px] font-bold text-neutral-400"
            title="Drag to reorder"
          >
            ⠿
          </span>
          <span className="rounded-full bg-primary-600/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-500">
            {layerLabel}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-bold text-heading">
            {option.title || "Untitled option"}
          </span>
          <label className="flex items-center gap-1 text-[11px] font-semibold text-neutral-400">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-primary-600"
              checked={option.isPublished}
              disabled={disabled}
              onChange={(event) => update({ isPublished: event.target.checked })}
            />
            Published
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={disabled || index === 0}
              onClick={() => moveOption(parentPath, index, -1)}
              className="rounded-md border border-ink/10 px-1.5 py-0.5 text-[11px] font-bold text-neutral-400 disabled:opacity-30"
              aria-label="Move option up"
              title="Move up"
            >
              ↑
            </button>
            <button
              type="button"
              disabled={disabled || index === siblingsAt(options, parentPath).length - 1}
              onClick={() => moveOption(parentPath, index, 1)}
              className="rounded-md border border-ink/10 px-1.5 py-0.5 text-[11px] font-bold text-neutral-400 disabled:opacity-30"
              aria-label="Move option down"
              title="Move down"
            >
              ↓
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => removeOption(path)}
              className="rounded-md border border-rose-500/40 px-1.5 py-0.5 text-[11px] font-bold text-rose-500"
              aria-label="Delete option"
              title="Delete option"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Option / Card Title</label>
            <input
              className={inputClass}
              value={option.title}
              disabled={disabled}
              placeholder="e.g. Chapter 1: Cell"
              onChange={(event) => update({ title: event.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Option Type</label>
            <select
              className={inputClass}
              value={option.optionType}
              disabled={disabled || isLast}
              onChange={(event) => {
                const nextType = event.target.value === "content" ? "content" : "layer";
                if (nextType === "content" && children.length > 0) {
                  const ok = window.confirm(
                    "Switching to learning content removes its child options. Continue?",
                  );
                  if (!ok) return;
                }
                patchNode(path, (node) => ({
                  ...node,
                  optionType: nextType,
                  contentType: nextType === "content" ? node.contentType ?? "pdf" : node.contentType,
                  contentRef: nextType === "content" ? node.contentRef ?? {} : null,
                  children: nextType === "content" ? [] : node.children,
                }));
              }}
            >
              {!isLast ? (
                <option value="layer">Opens next layer ({nextLayerLabel})</option>
              ) : null}
              <option value="content">Learning Content</option>
            </select>
            {isLast ? (
              <p className="mt-1 text-[10px] text-neutral-400">
                Last layer options open learning content directly.
              </p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Short Description (optional)</label>
            <input
              className={inputClass}
              value={option.description}
              disabled={disabled}
              placeholder="Shown under the card title for students"
              onChange={(event) => update({ description: event.target.value })}
            />
          </div>
        </div>

        {option.optionType === "content" && (
        <div className="mt-3 rounded-xl border border-primary-500/25 bg-primary-600/5 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Content Type</label>
              <select
                className={inputClass}
                value={contentType}
                disabled={disabled}
                onChange={(event) => {
                  const next = event.target.value as StructureContentType;
                  patchNode(path, (node) => ({
                    ...node,
                    contentType: next,
                    contentRef: node.contentRef ?? {},
                  }));
                }}
              >
                {STRUCTURE_CONTENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-neutral-400">
                {STRUCTURE_CONTENT_TYPES.find((type) => type.value === contentType)?.description}
              </p>
            </div>
            {contentType === "exam" ? (
              <>
                <div>
                  <label className={labelClass}>Existing Exam ID</label>
                  <input
                    className={inputClass}
                    value={ref.examId ?? ""}
                    disabled={disabled}
                    placeholder="Exam ID from Exam Control (linked to this course)"
                    onChange={(event) =>
                      patchNode(path, (node) =>
                        updateRef(node, { examId: event.target.value.trim() }),
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Or External Exam Link (optional)</label>
                  <input
                    className={inputClass}
                    value={ref.url ?? ""}
                    disabled={disabled}
                    placeholder="https://…"
                    onChange={(event) =>
                      patchNode(path, (node) => updateRef(node, { url: event.target.value.trim() }))
                    }
                  />
                </div>
              </>
            ) : null}
            {contentType === "live_class" || contentType === "recorded_class" ? (
              <>
                <div>
                  <label className={labelClass}>Existing Class ID (optional)</label>
                  <input
                    className={inputClass}
                    value={ref.classId ?? ""}
                    disabled={disabled}
                    placeholder="Class ID from existing class module"
                    onChange={(event) =>
                      patchNode(path, (node) =>
                        updateRef(node, { classId: event.target.value.trim() }),
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Class / Meeting URL</label>
                  <input
                    className={inputClass}
                    value={ref.videoUrl ?? ref.url ?? ""}
                    disabled={disabled}
                    placeholder="https://…"
                    onChange={(event) =>
                      patchNode(path, (node) =>
                        updateRef(node, {
                          videoUrl: event.target.value.trim(),
                          url: event.target.value.trim(),
                        }),
                      )
                    }
                  />
                </div>
              </>
            ) : null}
            {contentType === "pdf" || contentType === "notes" || contentType === "slide" ? (
              <>
                <div>
                  <label className={labelClass}>Existing Material ID (optional)</label>
                  <input
                    className={inputClass}
                    value={ref.materialId ?? ""}
                    disabled={disabled}
                    placeholder="Material ID from existing materials module"
                    onChange={(event) =>
                      patchNode(path, (node) =>
                        updateRef(node, { materialId: event.target.value.trim() }),
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>File URL</label>
                  <input
                    className={inputClass}
                    value={ref.fileUrl ?? ref.url ?? ""}
                    disabled={disabled}
                    placeholder="https://…/file.pdf"
                    onChange={(event) =>
                      patchNode(path, (node) =>
                        updateRef(node, {
                          fileUrl: event.target.value.trim(),
                          url: event.target.value.trim(),
                        }),
                      )
                    }
                  />
                </div>
              </>
            ) : null}
            {contentType === "video" ? (
              <div className="sm:col-span-2">
                <label className={labelClass}>Video URL</label>
                <input
                  className={inputClass}
                  value={ref.videoUrl ?? ref.url ?? ""}
                  disabled={disabled}
                  placeholder="https://youtube.com/watch?v=… or direct video URL"
                  onChange={(event) =>
                    patchNode(path, (node) =>
                      updateRef(node, {
                        videoUrl: event.target.value.trim(),
                        url: event.target.value.trim(),
                      }),
                    )
                  }
                />
              </div>
            ) : null}
            {contentType === "link" || contentType === "other" ? (
              <div className="sm:col-span-2">
                <label className={labelClass}>Resource URL</label>
                <input
                  className={inputClass}
                  value={ref.url ?? ref.fileUrl ?? ""}
                  disabled={disabled}
                  placeholder="https://…"
                  onChange={(event) =>
                    patchNode(path, (node) =>
                      updateRef(node, { url: event.target.value.trim() }),
                    )
                  }
                />
              </div>
            ) : null}
          </div>
        </div>
        )}

        {option.optionType === "layer" && (
          <div className="mt-3 border-l-2 border-primary-500/25 pl-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setCollapsedOptions((prev) => {
                    const next = new Set(prev);
                    if (next.has(key)) next.delete(key);
                    else next.add(key);
                    return next;
                  })
                }
                className="text-[11px] font-bold text-primary-500"
              >
                {openChildren ? "▾" : "▸"} Child options ({nextLayerLabel}) — {children.length}
              </button>
              {!isLast ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => addChild(path, depth)}
                  className={`${buttonSecondaryClass} px-2.5 py-1 text-[11px]`}
                >
                  + Add child option
                </button>
              ) : null}
            </div>
            {openChildren && children.length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-ink/15 px-3 py-2 text-[11px] text-neutral-400">
                No child options yet. Add child options for “{nextLayerLabel}”, or switch this option to Learning Content.
              </p>
            ) : null}
            {openChildren && children.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {children.map((child, childIndex) =>
                  renderOption(child, path, childIndex, depth + 1),
                )}
              </ul>
            ) : null}
          </div>
        )}
      </li>
    );
  };

  const publishedCount = countPublished(options);

  return (
    <div className="mt-4 rounded-2xl border border-primary-500/40 bg-primary-600/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-primary-600">
            Course Content Structure
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            Build any hierarchy you want — define layers, options and attach existing learning content. No fixed folder types.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className={`${buttonSecondaryClass} px-3 py-1.5 text-xs`}
          >
            Preview Student View
          </button>
        </div>
      </div>

      <div className="mt-4">
        <span className={labelClass}>Number of Layers</span>
        <div className="flex flex-wrap items-center gap-2">
          {[1, 2, 3, 4].map((count) => (
            <button
              key={count}
              type="button"
              disabled={disabled}
              onClick={() => applyLayerCount(count)}
              className={
                layers.length === count
                  ? "rounded-lg border border-primary-500/60 bg-primary-600/15 px-3 py-1.5 text-xs font-bold text-primary-500"
                  : `${buttonSecondaryClass} px-3 py-1.5 text-xs`
              }
            >
              {count} Layer{count === 1 ? "" : "s"}
            </button>
          ))}
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={50}
              value={customCount}
              disabled={disabled}
              onChange={(event) => setCustomCount(event.target.value)}
              placeholder="Custom"
              className={`${inputClass} w-24 py-1.5 text-xs`}
            />
            <button
              type="button"
              disabled={disabled || !customCount.trim()}
              onClick={() => applyLayerCount(Number(customCount))}
              className={`${buttonSecondaryClass} px-3 py-1.5 text-xs`}
            >
              Apply
            </button>
          </div>
          <span className="text-[11px] font-bold text-neutral-400">
            Current: {layers.length} layer{layers.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <span className={labelClass}>Layers</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              setLayers([...layers, createStructureLayer(layers.length)])
            }
            className={`${buttonSecondaryClass} px-3 py-1.5 text-xs`}
          >
            + Add Layer
          </button>
        </div>
        <ul className="mt-2 space-y-2">
          {layers.map((layer, index) => (
            <li
              key={layer.id}
              draggable={!disabled}
              onDragStart={(event) => {
                if (disabled) return;
                setDragLayer(index);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(event) => {
                if (dragLayer !== null) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragLayer === null || dragLayer === index) return;
                moveLayer(dragLayer, index);
                setDragLayer(null);
              }}
              onDragEnd={() => setDragLayer(null)}
              className="rounded-xl border border-ink/10 bg-dark-900/70 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="cursor-grab select-none rounded-md border border-ink/10 bg-ink/5 px-2 py-1 text-[11px] font-bold text-neutral-400" title="Drag to reorder">
                  ⠿
                </span>
                <span className="rounded-full bg-primary-600/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary-500">
                  Layer {index + 1}
                </span>
                <span className="text-[11px] text-neutral-400">
                  {index === layers.length - 1 ? "Final layer (content)" : `Opens “${layers[index + 1]?.name || `Layer ${index + 2}`}”`}
                </span>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    disabled={disabled || index === 0}
                    onClick={() => moveLayer(index, index - 1)}
                    className="rounded-md border border-ink/10 px-1.5 py-0.5 text-[11px] font-bold text-neutral-400 disabled:opacity-30"
                    aria-label={`Move layer ${index + 1} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={disabled || index === layers.length - 1}
                    onClick={() => moveLayer(index, index + 1)}
                    className="rounded-md border border-ink/10 px-1.5 py-0.5 text-[11px] font-bold text-neutral-400 disabled:opacity-30"
                    aria-label={`Move layer ${index + 1} down`}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    disabled={disabled || layers.length <= 1}
                    onClick={() => removeLayer(index)}
                    className={`${buttonDangerClass} px-2 py-0.5 text-[11px]`}
                    aria-label={`Remove layer ${index + 1}`}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Layer Name (internal)</label>
                  <input
                    className={inputClass}
                    value={layer.name}
                    disabled={disabled}
                    placeholder="e.g. Subject, Chapter, Class"
                    onChange={(event) =>
                      setLayers(
                        layers.map((item, i) =>
                          i === index ? { ...item, name: event.target.value } : item,
                        ),
                      )
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Display Heading (student-facing)</label>
                  <input
                    className={inputClass}
                    value={layer.heading}
                    disabled={disabled}
                    placeholder="e.g. Select Your Subject"
                    onChange={(event) =>
                      setLayers(
                        layers.map((item, i) =>
                          i === index ? { ...item, heading: event.target.value } : item,
                        ),
                      )
                    }
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className={labelClass}>
              {layers[0]?.name || "Layer 1"} Options — under “{layers[0]?.heading || "Layer 1"}”
            </span>
            <p className="text-[11px] text-neutral-400">
              Add options and nest child options layer by layer. Drag or use arrows to reorder.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={addRootOption}
            className={`${buttonPrimaryClass} px-3 py-1.5 text-xs`}
          >
            + Add Option
          </button>
        </div>
        {options.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-ink/15 px-4 py-6 text-center text-xs text-neutral-400">
            No options yet. Click “Add Option” to create the first card for “{layers[0]?.heading || "Layer 1"}”.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {options.map((option, index) => renderOption(option, [], index, 0))}
          </ul>
        )}
      </div>

      <p className="mt-3 text-[11px] text-neutral-400">
        {layers.length} layer{layers.length === 1 ? "" : "s"} · {publishedCount} published option{publishedCount === 1 ? "" : "s"}
      </p>

      {previewOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Student structure preview"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-ink/10 bg-dark-950 p-5 shadow-2xl sm:rounded-3xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-heading">Student View Preview</h3>
                <p className="text-xs text-neutral-400">Only published options are shown, exactly as students will navigate.</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className={`${buttonSecondaryClass} px-3 py-1.5 text-xs`}
              >
                Close ✕
              </button>
            </div>
            <StructurePreview layers={layers} options={options} />
          </div>
        </div>
      )}
    </div>
  );
}

function countPublished(options: StructureOptionNode[]): number {
  return options.reduce(
    (sum, option) =>
      sum + (option.isPublished ? 1 : 0) + countPublished(option.children ?? []),
    0,
  );
}

export function StructurePreview({
  layers,
  options,
}: {
  layers: CourseStructureDraft["layers"];
  options: StructureOptionNode[];
}) {
  const [path, setPath] = useState<number[]>([]);
  const depth = path.length;
  const currentOptions = (() => {
    let list = options;
    for (const index of path) {
      const node = list[index];
      if (!node) return [];
      list = (node.children ?? []).filter((child) => child.isPublished);
    }
    return list.filter((option) => option.isPublished);
  })();
  const breadcrumb = (() => {
    const trail: string[] = [];
    let list = options;
    for (const index of path) {
      const node = list[index];
      if (!node) break;
      trail.push(node.title);
      list = node.children ?? [];
    }
    return trail;
  })();
  const layer = layers[depth] ?? layers[layers.length - 1];

  return (
    <div className="mt-4 rounded-2xl border border-ink/10 bg-dark-900 p-4">
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-neutral-400">
        <button
          type="button"
          onClick={() => setPath([])}
          className={depth === 0 ? "text-primary-500" : "hover:text-heading"}
        >
          Course Content
        </button>
        {breadcrumb.map((label, index) => (
          <span key={`${label}-${index}`} className="flex items-center gap-2">
            <span>/</span>
            <button
              type="button"
              onClick={() => setPath(path.slice(0, index + 1))}
              className={index === breadcrumb.length - 1 ? "text-primary-500" : "hover:text-heading"}
            >
              {label}
            </button>
          </span>
        ))}
      </div>
      <h4 className="mt-3 text-lg font-extrabold text-heading">
        {layer?.heading || `Layer ${depth + 1}`}
      </h4>
      {currentOptions.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-ink/15 px-4 py-8 text-center text-xs text-neutral-400">
          No published options at this level.
        </p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {currentOptions.map((option, index) => {
            const childLayer = layers[depth + 1];
            const canOpenLayer = option.optionType === "layer" && depth + 1 < layers.length;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  if (canOpenLayer) setPath([...path, index]);
                }}
                className={`group rounded-2xl border border-ink/10 bg-dark-950 p-4 text-left transition ${
                  canOpenLayer ? "hover:border-primary-500/60" : "cursor-default"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600/15 text-sm font-black text-primary-500">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    {option.optionType === "content"
                      ? structureContentTypeLabel(option.contentType)
                      : childLayer?.name || "Folder"}
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-heading group-hover:text-primary-500">
                  {option.title}
                </p>
                {option.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-neutral-400">{option.description}</p>
                ) : null}
                {canOpenLayer && childLayer ? (
                  <p className="mt-2 text-[11px] font-semibold text-primary-500">
                    Opens {childLayer.heading || childLayer.name} →
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function makeDefaultStructure(layerCount = 1): CourseStructureDraft {
  return {
    layers: Array.from({ length: Math.max(1, layerCount) }, (_, index) => ({
      id: makeStructureId("layer"),
      name: `Layer ${index + 1}`,
      heading: `Select Layer ${index + 1}`,
    })),
    options: [],
  };
}
