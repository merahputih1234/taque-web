import test from "node:test";
import assert from "node:assert/strict";
import { privacyPolicy, termsOfUse, type LegalDocument } from "../src/lib/legal-content.ts";

// The legal pages describe what TaQue does with data, never which software, database or vendor does it.
const FORBIDDEN = ["PostgreSQL", "Postgres", "Google", "Firebase", "Gemini", "OCR", "Prisma", "API key", "server", "database", "basis data"];

const fullText = (doc: LegalDocument) =>
  [doc.title, doc.description, ...doc.highlights.flatMap((h) => [h.title, h.text]), ...doc.sections.flatMap((s) => [s.title, ...s.paragraphs])]
    .join("\n")
    .toLowerCase();

for (const doc of [privacyPolicy, termsOfUse]) {
  test(`${doc.title} names none of the software or vendors behind TaQue`, () => {
    const text = fullText(doc);
    assert.deepEqual(FORBIDDEN.filter((word) => text.includes(word.toLowerCase())), []);
  });
}

test("both documents carry the same date and three highlights", () => {
  assert.equal(privacyPolicy.updated, termsOfUse.updated);
  assert.equal(privacyPolicy.highlights.length, 3);
  assert.equal(termsOfUse.highlights.length, 3);
});
