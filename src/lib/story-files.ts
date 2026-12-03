import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { ChapterSchema, StoryIndexSchema, type Chapter, type Story } from "./schema.ts";

// 作品ディレクトリの読み込みとスキーマ検証。node:fs を使うためサーバ側とスクリプト専用

export type FileIssue = { file: string; message: string };

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

function formatZodError(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.length ? i.path.join(".") : "(ルート)"}: ${i.message}`);
}

/** 作品ディレクトリ内の全JSON(索引と chapters/ 配下の全ファイル)をスキーマで検証する */
export function validateStoryDir(dir: string): FileIssue[] {
  const issues: FileIssue[] = [];
  const check = (file: string, schema: z.ZodType) => {
    const rel = path.relative(dir, file);
    let data: unknown;
    try {
      data = readJson(file);
    } catch (e) {
      issues.push({ file: rel, message: `JSONとして読めません: ${(e as Error).message}` });
      return;
    }
    const result = schema.safeParse(data);
    if (!result.success) {
      for (const m of formatZodError(result.error)) issues.push({ file: rel, message: m });
    }
  };

  const indexFile = path.join(dir, "index.json");
  if (!existsSync(indexFile)) {
    issues.push({ file: "index.json", message: "索引ファイルがありません" });
  } else {
    check(indexFile, StoryIndexSchema);
    // アイコン画像は索引から参照されるファイルなので、ここで存在を確かめる
    const parsed = StoryIndexSchema.safeParse(readJson(indexFile));
    if (parsed.success) {
      for (const c of parsed.data.characters) {
        if (c.icon !== undefined && !existsSync(path.join(dir, c.icon))) {
          issues.push({ file: "index.json", message: `キャラ「${c.id}」のアイコン「${c.icon}」がありません` });
        }
      }
    }
  }

  const chapterDir = path.join(dir, "chapters");
  if (existsSync(chapterDir)) {
    for (const name of readdirSync(chapterDir).sort()) {
      if (name.endsWith(".json")) check(path.join(chapterDir, name), ChapterSchema);
    }
  }
  return issues;
}

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

/** キャラのアイコン画像を data URL にして返す。作品は public/ の外にあるため、画面へは埋め込みで渡す */
export function loadIcons(dir: string, story: Story): Record<string, string> {
  const icons: Record<string, string> = {};
  for (const c of story.index.characters) {
    if (c.icon === undefined) continue;
    const mime = MIME[path.extname(c.icon).toLowerCase()] ?? "application/octet-stream";
    icons[c.id] = `data:${mime};base64,${readFileSync(path.join(dir, c.icon)).toString("base64")}`;
  }
  return icons;
}

/** 索引を起点に作品を読み込む。スキーマ違反や読めない章ファイルがあれば例外を投げる */
export function loadStoryDir(dir: string): Story {
  const index = StoryIndexSchema.parse(readJson(path.join(dir, "index.json")));
  const chapters: Record<string, Chapter> = {};
  for (const ref of index.chapters) {
    // 重複idは先勝ちで読み、指摘は構造lintに任せる
    if (Object.hasOwn(chapters, ref.id)) continue;
    chapters[ref.id] = ChapterSchema.parse(readJson(path.join(dir, ref.file)));
  }
  return { index, chapters };
}
