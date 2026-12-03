import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ChapterSchema, StoryIndexSchema } from "../src/lib/schema.ts";
import { validateStoryDir } from "../src/lib/story-files.ts";
import { buildJsonSchema } from "../src/lib/json-schema.ts";
import { STORY_CATALOG } from "../src/stories/catalog.ts";
import { miniStory } from "./helpers.ts";

const ROOT = path.resolve(import.meta.dirname, "..");

describe("スキーマ検証", () => {
  it.each(STORY_CATALOG)("同梱作品 $slug の全JSONがスキーマを通る", ({ dir }) => {
    expect(validateStoryDir(path.join(ROOT, dir))).toEqual([]);
  });

  it("検査用作品はスキーマを通る", () => {
    const s = miniStory();
    expect(StoryIndexSchema.safeParse(s.index).success).toBe(true);
    for (const c of Object.values(s.chapters)) expect(ChapterSchema.safeParse(c).success).toBe(true);
  });

  it("formatVersion 違い、未知のフィールド、空の lines を弾く", () => {
    const s = miniStory();
    expect(StoryIndexSchema.safeParse({ ...s.index, formatVersion: 2 }).success).toBe(false);
    expect(StoryIndexSchema.safeParse({ ...s.index, extra: 1 }).success).toBe(false);
    const ch1 = s.chapters.ch1!;
    expect(ChapterSchema.safeParse({ ...ch1, lines: [] }).success).toBe(false);
    expect(ChapterSchema.safeParse({ ...ch1, lines: [{ text: "x", speaker: "a" }] }).success).toBe(false);
  });

  it("ナレーション行や表示条件など v0.1 に無い要素を弾く", () => {
    const ch1 = miniStory().chapters.ch1!;
    expect(ChapterSchema.safeParse({ ...ch1, lines: [{ narration: "地の文" }] }).success).toBe(false);
    const choice = { ...ch1.choices[0]!, requires: ["f_left"] };
    expect(ChapterSchema.safeParse({ ...ch1, choices: [choice] }).success).toBe(false);
  });

  it("壊れた作品ディレクトリでは、索引に載っていない章ファイルも含めて指摘する", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "story-"));
    mkdirSync(path.join(dir, "chapters"));
    writeFileSync(path.join(dir, "index.json"), JSON.stringify({ ...miniStory().index, engine: "ai" }));
    writeFileSync(path.join(dir, "chapters", "orphan.json"), JSON.stringify({ id: "orphan" }));
    writeFileSync(path.join(dir, "chapters", "bad.json"), "{");
    const files = validateStoryDir(dir).map((i) => i.file);
    expect(files).toContain("index.json");
    expect(files).toContain(path.join("chapters", "orphan.json"));
    expect(files).toContain(path.join("chapters", "bad.json"));
  });
});

describe("JSON Schema の形式文書", () => {
  it("docs/schema.json が zod の正本から生成した内容と一致する(npm run gen:schema で更新)", () => {
    const file = path.resolve(import.meta.dirname, "../docs/schema.json");
    const onDisk = JSON.parse(readFileSync(file, "utf8"));
    expect(onDisk).toEqual(buildJsonSchema());
  });
});

describe("同梱作品の一覧", () => {
  it.each(STORY_CATALOG)("$slug のフォルダ名と slug が一致する", ({ slug, dir }) => {
    expect(dir).toBe(`src/stories/${slug}`);
  });
});