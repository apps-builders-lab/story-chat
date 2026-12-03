import path from "node:path";
import { describe, expect, it } from "vitest";
import { replay, type Action } from "../src/lib/engine/index.ts";
import { lintStory } from "../src/lib/lint.ts";
import { loadStoryDir } from "../src/lib/story-files.ts";

// チュートリアル作品の録画再生テスト

const story = loadStoryDir(path.resolve(import.meta.dirname, "../src/stories/tutorial"));
const NAME = "ハル";

const ROUTE_FULL: Action[] = [
  { chapter: "ch1", choice: "c1" },
  { chapter: "ch2", choice: "c1" },
];
const ROUTE_QUICK: Action[] = [
  { chapter: "ch1", choice: "c2" },
  { chapter: "ch2", choice: "c2" },
];

function texts(actions: Action[]) {
  return replay(story, NAME, actions).transcript.map((e) =>
    e.kind === "chapter" ? `# ${e.charaName}` : e.kind === "choice" ? `> ${e.text}` : e.text,
  );
}

describe("チュートリアル作品", () => {
  it("構造lintの指摘が無い", () => {
    expect(lintStory(story)).toEqual([]);
  });

  it("経路A: ミントと話すと ed_full に至り、会話相手が切り替わる", () => {
    const { state } = replay(story, NAME, ROUTE_FULL);
    expect(state.ending).toBe("ed_full");
    expect(state.flags).toEqual(["flag_met_mint", "flag_polite"]);
    const out = texts(ROUTE_FULL);
    expect(out.slice(0, 2)).toEqual(["# 案内役のナビ", "はじめまして、ハルさん。案内役のナビです。"]);
    expect(out).toContain("> はい、よろしくお願いします");
    expect(out).toContain("# ミント");
    expect(out.at(-1)).toBe("このチュートリアルはここでおしまい。ほかの物語も楽しんでね、ハル!");
  });

  it("経路B: 終わりにすると ed_quick に至る", () => {
    const { state } = replay(story, NAME, ROUTE_QUICK);
    expect(state.ending).toBe("ed_quick");
    expect(state.flags).toEqual(["flag_casual"]);
    const out = texts(ROUTE_QUICK);
    expect(out).toContain("> もうわかったので終わりにする");
    expect(out).not.toContain("# ミント");
    expect(out.at(-1)).toBe("それではハルさん、物語の世界へいってらっしゃい。");
    expect(out.join("\n")).not.toContain("%name%");
  });

  it("再生は決定的", () => {
    expect(replay(story, NAME, ROUTE_FULL)).toEqual(replay(story, NAME, ROUTE_FULL));
  });
});
