import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeHtmlEntities } from "../lib/html-text.ts";

test("decodes named HTML entities from YouTube snippets", () => {
  assert.equal(
    decodeHtmlEntities("Test  &quot; In My Bag &quot; &amp; Friends"),
    "Test  \" In My Bag \" & Friends",
  );
});

test("decodes numeric HTML entities from YouTube snippets", () => {
  assert.equal(decodeHtmlEntities("Don&#39;t Stop &#x1f3b5;"), "Don't Stop 🎵");
});
