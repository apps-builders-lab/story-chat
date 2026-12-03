import { describe, expect, it } from "vitest";
import { isCharaSwitch, jitter, revealSteps, typingTime } from "../src/app/_components/reveal.ts";
import type { TranscriptEntry } from "../src/lib/engine/index.ts";

const chapter = (chara: string): TranscriptEntry => ({ kind: "chapter", chapterId: "x", chara, charaName: chara });
const line = (text: string): TranscriptEntry => ({ kind: "line", chapterId: "x", text });
const choice: TranscriptEntry = { kind: "choice", chapterId: "x", choiceId: "c1", text: "はい" };

describe("相手の反応の段取り", () => {
  const t = [chapter("a"), line("短い"), line("これはもう少し長い文です。"), choice, chapter("a"), line("続き"), choice, chapter("b"), line("交代")];

  it("読者の選んだ吹き出しは待たずに出す", () => {
    expect(revealSteps(t, 3)).toEqual([{ delay: 0, action: "show", typing: false }]);
  });

  it("開始章の入口は待たずに出す", () => {
    expect(revealSteps(t, 0)).toEqual([{ delay: 0, action: "show", typing: false }]);
  });

  it("読者が送った後は、まず既読が付き、それから相手が打ち始める", () => {
    const steps = revealSteps(t, 4);
    expect(steps.map((s) => s.action)).toEqual(["read", "show"]);
    expect(steps[0]!.typing).toBe(false);
    expect(steps[0]!.delay).toBeGreaterThan(300);
    expect(revealSteps(t, 5)).toEqual([{ delay: typingTime("続き"), action: "show", typing: true }]);
  });

  it("会話相手が切り替わるときは、既読の後に区切りの間を置く", () => {
    expect(isCharaSwitch(t, 7)).toBe(true);
    expect(isCharaSwitch(t, 4)).toBe(false);
    expect(revealSteps(t, 7).map((s) => [s.action, s.delay > 0])).toEqual([["read", true], ["show", true]]);
  });

  it("相手の発言は入力中を挟んで届き、長い文ほど打つのに時間がかかる", () => {
    const steps = revealSteps(t, 2);
    expect(steps).toHaveLength(1);
    expect(steps[0]!.typing).toBe(true);
    expect(typingTime("あ")).toBeLessThan(typingTime("これはもう少し長い文です。"));
  });

  it("打つ時間には上限がある", () => {
    expect(typingTime("あ".repeat(500))).toBeLessThanOrEqual(Math.round(1200 * 1.15));
  });

  it("揺らぎは 0.85 から 1.15 の範囲で、同じ文には同じ値になる", () => {
    for (const s of ["", "あ", "こんにちは", "%name%さん", "あ".repeat(100)]) {
      expect(jitter(s)).toBeGreaterThanOrEqual(0.85);
      expect(jitter(s)).toBeLessThanOrEqual(1.15);
      expect(jitter(s)).toBe(jitter(s));
    }
    expect(new Set(["a", "b", "c", "d"].map(jitter)).size).toBeGreaterThan(1);
  });

  it("同じ入力には同じ段取りを返す", () => {
    expect(t.map((_, i) => revealSteps(t, i))).toEqual(t.map((_, i) => revealSteps(t, i)));
  });
});
