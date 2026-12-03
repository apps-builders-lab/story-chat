import { describe, expect, it } from "vitest";
import { isCharaSwitch, revealDelay } from "../src/app/_components/reveal.ts";
import type { TranscriptEntry } from "../src/lib/engine/index.ts";

const chapter = (chara: string): TranscriptEntry => ({ kind: "chapter", chapterId: "x", chara, charaName: chara });
const line = (text: string): TranscriptEntry => ({ kind: "line", chapterId: "x", text });
const choice: TranscriptEntry = { kind: "choice", chapterId: "x", choiceId: "c1", text: "はい" };

describe("発言を届ける間隔", () => {
  const t = [chapter("a"), line("短い"), line("これはもう少し長い文です。"), line("次"), choice, chapter("a"), line("続き"), choice, chapter("b"), line("交代")];

  it("最初の発言と、選択の後の最初の返事は短い間で届く", () => {
    expect(revealDelay(t, 0)).toBe(0);
    expect(revealDelay(t, 1)).toBe(500);
    expect(revealDelay(t, 6)).toBe(500);
    expect(revealDelay(t, 9)).toBe(500);
  });

  it("続く発言は、直前の発言が長いほど待ち、上限で頭打ちになる", () => {
    expect(revealDelay(t, 2)).toBeLessThan(revealDelay(t, 3));
    expect(revealDelay([line("あ".repeat(500)), line("次")], 1)).toBe(1400);
  });

  it("読者の選んだ吹き出しは待たずに出す", () => {
    expect(revealDelay(t, 4)).toBe(0);
  });

  it("会話相手が切り替わる章の入口だけ区切りの間を置く", () => {
    expect(isCharaSwitch(t, 5)).toBe(false);
    expect(revealDelay(t, 5)).toBe(0);
    expect(isCharaSwitch(t, 8)).toBe(true);
    expect(revealDelay(t, 8)).toBe(350);
  });

  it("同じ入力には同じ値を返す", () => {
    expect(t.map((_, i) => revealDelay(t, i))).toEqual(t.map((_, i) => revealDelay(t, i)));
  });
});