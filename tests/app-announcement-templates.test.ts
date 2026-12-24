import test from "node:test";
import assert from "node:assert/strict";
import {
  APP_ANNOUNCEMENT_BODY_MAX,
  APP_ANNOUNCEMENT_TEMPLATES,
  APP_ANNOUNCEMENT_TITLE_MAX,
} from "../src/lib/app-announcement-templates.ts";

test("there are several built-in templates, each with its own id", () => {
  assert.ok(APP_ANNOUNCEMENT_TEMPLATES.length >= 4);
  const ids = APP_ANNOUNCEMENT_TEMPLATES.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every template fits the title and body limits the server enforces", () => {
  for (const item of APP_ANNOUNCEMENT_TEMPLATES) {
    assert.ok(item.title.trim().length >= 3 && item.title.length <= APP_ANNOUNCEMENT_TITLE_MAX, `${item.id}: judul`);
    assert.ok(item.body.trim().length >= 5 && item.body.length <= APP_ANNOUNCEMENT_BODY_MAX, `${item.id}: isi`);
  }
});

test("templates are plain text, without WhatsApp bold or italic marks", () => {
  for (const item of APP_ANNOUNCEMENT_TEMPLATES) {
    assert.equal(/[*_]/.test(item.body), false, item.id);
  }
});
