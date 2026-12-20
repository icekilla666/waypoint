import assert from "node:assert/strict";
import { test } from "node:test";
import { articleSections } from "../src/features/places/article-sections.ts";

test("полный текст сохраняет абзацы и заголовки без пустых разделов", () => {
  const blocks = articleSections(
    "Вступление\n\n== История ==\n\nПервая часть\n\nВторая часть\n\n== Пустой раздел ==",
  );
  assert.equal(blocks.length, 2);
  assert.equal(blocks[1].title, "История");
  assert.deepEqual(blocks[1].paragraphs, ["Первая часть", "Вторая часть"]);
});
