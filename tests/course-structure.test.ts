import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  emptyCourseStructure,
  resizeCourseStructure,
  normalizeCourseStructurePayload,
  createStructureOption,
  structureContentTypeLabel,
} from "../src/lib/course-structure-shared.ts";

describe("dynamic course structure — pure helpers", () => {
  it("creates a default structure with the requested layer count", () => {
    const draft = emptyCourseStructure(3);
    assert.equal(draft.layers.length, 3);
    assert.equal(draft.options.length, 0);
  });

  it("adds layers while keeping existing layer configuration", () => {
    const draft = emptyCourseStructure(2);
    draft.layers[0].name = "Paper";
    draft.layers[0].heading = "Select Your Paper";
    const next = resizeCourseStructure(draft, 4);
    assert.equal(next.layers.length, 4);
    assert.equal(next.layers[0].name, "Paper");
    assert.equal(next.layers[0].heading, "Select Your Paper");
  });

  it("drops deeper options when layers are reduced", () => {
    const root = createStructureOption(0, 3);
    root.optionType = "layer";
    const child = createStructureOption(1, 3);
    child.optionType = "layer";
    const grandchild = createStructureOption(2, 3);
    grandchild.optionType = "content";
    child.children = [grandchild];
    root.children = [child];
    const draft = { layers: emptyCourseStructure(3).layers, options: [root] };
    const next = resizeCourseStructure(draft, 2);
    assert.equal(next.options.length, 1);
    assert.equal(next.options[0].children.length, 1);
    assert.equal(next.options[0].children[0].children.length, 0);
    assert.equal(next.options[0].children[0].optionType, "content");
  });

  it("normalizes nested payloads and preserves unpublished flags", () => {
    const normalized = normalizeCourseStructurePayload(
      {
        layers: [
          { id: "layer-a", name: "Paper", heading: "Select Paper" },
          { id: "layer-b", name: "Subject", heading: "Select Subject" },
        ],
        options: [
          {
            id: "opt-a",
            title: "Paper 1",
            optionType: "layer",
            isPublished: true,
            children: [
              {
                id: "opt-b",
                title: "Anatomy",
                optionType: "content",
                contentType: "pdf",
                contentRef: { fileUrl: "https://example.com/a.pdf" },
                isPublished: false,
              },
            ],
          },
        ],
      },
      1,
    );
    assert.equal(normalized.layers.length, 2);
    assert.equal(normalized.options[0].children[0].isPublished, false);
    assert.equal(normalized.options[0].children[0].contentType, "pdf");
  });

  it("provides human labels for every content type", () => {
    assert.equal(structureContentTypeLabel("live_class"), "Live Class");
    assert.equal(structureContentTypeLabel("recorded_class"), "Recorded Class");
    assert.equal(structureContentTypeLabel("exam"), "Exam");
    assert.equal(structureContentTypeLabel("pdf"), "PDF");
    assert.equal(structureContentTypeLabel(null), "Learning Content");
  });
});
