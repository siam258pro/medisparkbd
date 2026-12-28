import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FAVICON_PATHS,
  FAVICON_VARIANTS,
  faviconAssetUrl,
  isFaviconVariant,
  faviconVariantUrl,
} from "../src/lib/favicon-versions.ts";

describe("favicon variant urls", () => {
  it("defines all required variants", () => {
    assert.deepEqual([...FAVICON_VARIANTS], [
      "icon-192",
      "icon-512",
      "maskable-192",
      "maskable-512",
      "apple-touch",
      "favicon-48",
      "favicon-32",
      "favicon-16",
      "favicon-ico",
    ]);
    for (const variant of FAVICON_VARIANTS) {
      assert.ok(isFaviconVariant(variant));
      assert.ok(DEFAULT_FAVICON_PATHS[variant as keyof typeof DEFAULT_FAVICON_PATHS]);
    }
  });

  it("rejects unknown variants", () => {
    assert.equal(isFaviconVariant("nope"), false);
  });

  it("returns default paths when no custom favicon is set", () => {
    const url = faviconAssetUrl(
      { faviconUrl: null, faviconUpdatedAt: null },
      "icon-192",
    );
    assert.equal(url, "/icons/icon-192-v2.png");
  });

  it("version-busts custom favicon icon urls", () => {
    const url = faviconAssetUrl(
      { faviconUrl: "https://x/medifiles/website/favicon/uuid.png", faviconUpdatedAt: 1700000000000 },
      "icon-512",
    );
    assert.equal(url, "/api/pwa/icon/icon-512?v=1700000000000");
  });

  it("omits version when not provided", () => {
    const url = faviconVariantUrl("maskable-192");
    assert.equal(url, "/api/pwa/icon/maskable-192");
  });
});
