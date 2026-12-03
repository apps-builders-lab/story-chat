import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// CLAUDE.md §8: 全角英数字、長い横棒、簡体字を混入しない。簡体字は日本語に無い頻出字だけを見る簡易検査
const FULLWIDTH_ALNUM = /[０-９Ａ-Ｚａ-ｚ]/;
const LONG_DASH = /[—―]/;
const SIMPLIFIED = /[们这说时还么见对让过话发题样经问开现给关头间实东觉记边门车长马鸟钱]/;

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGETS = ["src", "scripts", "tests", "CLAUDE.md", "README.md"];

function walk(p: string): string[] {
  const full = path.join(ROOT, p);
  if (statSync(full).isFile()) return [p];
  return readdirSync(full).flatMap((n) => walk(path.join(p, n)));
}

const files = TARGETS.flatMap(walk).filter((f) => /\.(ts|tsx|json|css|md)$/.test(f) && !f.endsWith("text-quality.test.ts"));

describe("文言の品質", () => {
  it.each(files)("%s に全角英数字・長い横棒・簡体字が無い", (file) => {
    const lines = readFileSync(path.join(ROOT, file), "utf8").split("\n");
    const bad = lines
      .map((l, i) => ({ n: i + 1, l }))
      .filter(({ l }) => FULLWIDTH_ALNUM.test(l) || LONG_DASH.test(l) || SIMPLIFIED.test(l));
    expect(bad).toEqual([]);
  });
});
