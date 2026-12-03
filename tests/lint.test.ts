import { describe, expect, it } from "vitest";
import { lintStory, type LintCode } from "../src/lib/lint.ts";
import { cloneStory, miniStory } from "./helpers.ts";
import type { Story } from "../src/lib/schema.ts";

function codes(story: Story): LintCode[] {
  return lintStory(story).map((i) => i.code);
}

function broken(edit: (s: Story) => void): Story {
  const s = cloneStory(miniStory());
  edit(s);
  return s;
}

const ch = (s: Story, id: string) => {
  const c = s.chapters[id];
  if (!c) throw new Error(id);
  return c;
};

describe("構造lint", () => {
  it("正しい作品には指摘が無い", () => {
    expect(lintStory(miniStory())).toEqual([]);
  });

  it("選択肢の to が未定義の章を指すと指摘する", () => {
    expect(codes(broken((s) => (ch(s, "ch3").choices[0]!.to = "ch9")))).toContain("undefined-chapter");
  });

  it("chara がキャラ一覧に無いと指摘する", () => {
    expect(codes(broken((s) => (ch(s, "ch1").chara = "zzz")))).toContain("undefined-chara");
  });

  it("ending がエンディング一覧に無いと指摘する", () => {
    expect(codes(broken((s) => (ch(s, "ch2").ending = "ed_x")))).toContain("undefined-ending");
  });

  it("set のフラグが flags に無いと指摘する", () => {
    expect(codes(broken((s) => (ch(s, "ch1").choices[0]!.set = ["f_unknown"])))).toContain("undefined-flag");
  });

  it("開始章が索引に無いと指摘する", () => {
    expect(codes(broken((s) => (s.index.firstChapter = "ch0")))).toContain("undefined-chapter");
  });

  it("到達できない章とエンディングを指摘する", () => {
    const s = broken((s) => (ch(s, "ch3").choices[0]!.to = "ch2"));
    const c = codes(s);
    expect(c).toContain("unreachable-chapter");
    expect(c).toContain("unreachable-ending");
    expect(c).toContain("multiple-parents");
  });

  it("章の合流(親が2つ)を指摘する", () => {
    const s = broken((s) => ch(s, "ch3").choices.push({ id: "back", label: "戻る", to: "ch2" }));
    expect(codes(s)).toContain("multiple-parents");
  });

  it("同じ章から同じ行き先への複数の選択肢は合流ではない", () => {
    const s = broken((s) => ch(s, "ch3").choices.push({ id: "go2", label: "急いで進む", to: "ch4" }));
    expect(lintStory(s)).toEqual([]);
  });

  it("開始章へ戻る選択肢を指摘する", () => {
    const s = broken((s) => ch(s, "ch3").choices.push({ id: "loop", label: "最初へ", to: "ch1" }));
    expect(codes(s)).toContain("first-chapter-has-parent");
  });

  it("エンディング一覧と章の ending の食い違いを指摘する", () => {
    expect(codes(broken((s) => (s.index.endings[0]!.chapter = "ch3")))).toContain("ending-mismatch");
  });

  it("選択肢の無い非エンディング章と、選択肢を持つエンディング章を指摘する", () => {
    expect(codes(broken((s) => (ch(s, "ch3").choices = [])))).toContain("dead-end");
    expect(
      codes(broken((s) => ch(s, "ch2").choices.push({ id: "x", label: "x", to: "ch4" }))),
    ).toContain("ending-has-choices");
  });

  it("id の重複と、章ファイルの id と索引の食い違いを指摘する", () => {
    expect(codes(broken((s) => s.index.characters.push({ id: "a", name: "別人" })))).toContain("duplicate-id");
    expect(codes(broken((s) => s.index.flags.push("f_left")))).toContain("duplicate-id");
    expect(
      codes(broken((s) => ch(s, "ch1").choices.push({ id: "left", label: "左", to: "ch2" }))),
    ).toContain("duplicate-id");
    expect(codes(broken((s) => (ch(s, "ch4").id = "ch44")))).toContain("chapter-id-mismatch");
  });

  it("指摘の文言は日本語で、対象を名指しする", () => {
    const [issue] = lintStory(broken((s) => (ch(s, "ch3").choices[0]!.to = "ch9")));
    expect(issue?.message).toContain("ch9");
  });
});
