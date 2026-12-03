import path from "node:path";
import { describe, expect, it } from "vitest";
import { replay } from "../src/lib/engine/index.ts";
import { loadStoryDir } from "../src/lib/story-files.ts";
import { avatarColor, canDeliver, entryTime, roomOf, skipTarget, summarizeRooms } from "../src/app/_components/rooms.ts";

// サンプル作品: ch1, ch2 はみら、ch3 はカイ先輩、ch4 はみら、ch5 はカイ先輩
const story = loadStoryDir(path.resolve(import.meta.dirname, "../src/stories/sample"));
const toCh4 = replay(story, "ハル", [
  { chapter: "ch1", choice: "c1" },
  { chapter: "ch2", choice: "c1" },
  { chapter: "ch3", choice: "c1" },
]).transcript;

const firstIndex = (pred: (i: number) => boolean) => toCh4.findIndex((_, i) => pred(i));
const ch3Start = firstIndex((i) => toCh4[i]!.kind === "chapter" && toCh4[i]!.chapterId === "ch3");
const ch4Start = firstIndex((i) => toCh4[i]!.kind === "chapter" && toCh4[i]!.chapterId === "ch4");

describe("トークルーム", () => {
  it("発言は章の会話相手の部屋に入り、読者の選んだ吹き出しは選んだ章の部屋に入る", () => {
    const ch3Choice = toCh4.find((e) => e.kind === "choice" && e.chapterId === "ch3")!;
    expect(roomOf(story, ch3Choice)).toBe("kai");
    const ch4Line = toCh4.find((e) => e.kind === "line" && e.chapterId === "ch4")!;
    expect(roomOf(story, ch4Line)).toBe("mira");
  });

  it("一覧は新しい順で、最後の発言と未読数を持つ", () => {
    const visible = toCh4.slice(0, ch3Start + 3);
    const rooms = summarizeRooms(story, visible, { mira: ch3Start });
    expect(rooms.map((r) => r.chara)).toEqual(["kai", "mira"]);
    expect(rooms[0]!.unread).toBe(2);
    expect(rooms[1]!.unread).toBe(0);
    expect(rooms[1]!.lastText).toBe("あなた: わかった、先輩に聞いてみる");
  });

  it("開いていない部屋への発言は、最初の1件だけ届いて止まる", () => {
    const seen = { mira: ch3Start, kai: ch4Start };
    // カイ先輩の部屋を開いたまま、みらからの発言が来る
    expect(canDeliver(story, toCh4, ch4Start + 1, "kai", seen)).toBe(true);
    expect(canDeliver(story, toCh4, ch4Start + 2, "kai", seen)).toBe(false);
    // みらの部屋を開けば続きが届く
    expect(canDeliver(story, toCh4, ch4Start + 2, "mira", { ...seen, mira: ch4Start + 2 })).toBe(true);
  });

  it("飛ばしても、開いていない部屋の2件目より先へは進まない", () => {
    const seen = { mira: ch3Start, kai: ch4Start };
    expect(skipTarget(story, toCh4, ch3Start + 1, "kai", seen)).toBe(ch4Start + 2);
    expect(skipTarget(story, toCh4, ch4Start + 2, "mira", { ...seen, mira: ch4Start + 2 })).toBe(toCh4.length);
  });

  it("一覧を見ている間(部屋を開いていない)も、最初の1件だけ届く", () => {
    expect(canDeliver(story, toCh4, 1, null, {})).toBe(true);
    expect(canDeliver(story, toCh4, 2, null, {})).toBe(false);
  });
});

describe("送信時刻とアイコンの色", () => {
  const base = {
    index: {
      formatVersion: 1 as const,
      engine: "scripted" as const,
      meta: { title: "t" },
      characters: [{ id: "a", name: "A" }],
      firstChapter: "ch1",
      chapters: [{ id: "ch1", file: "chapters/ch1.json" }],
      endings: [{ id: "e", chapter: "ch1" }],
      flags: [],
    },
  };
  const t = [
    { kind: "chapter" as const, chapterId: "ch1", chara: "a", charaName: "A" },
    { kind: "line" as const, chapterId: "ch1", text: "1" },
    { kind: "line" as const, chapterId: "ch1", text: "2" },
    { kind: "choice" as const, chapterId: "ch1", choiceId: "c", text: "返事" },
  ];

  it("行の time が章の time より優先され、返事は章の最後の発言と同じ時刻になる", () => {
    const story = {
      ...base,
      chapters: { ch1: { id: "ch1", chara: "a", time: "21:00", lines: [{ text: "1" }, { text: "2", time: "21:03" }], choices: [], ending: "e" } },
    };
    expect([0, 1, 2, 3].map((i) => entryTime(story, t, i))).toEqual([null, "21:00", "21:03", "21:03"]);
  });

  it("time が無ければ時刻を出さない", () => {
    const story = { ...base, chapters: { ch1: { id: "ch1", chara: "a", lines: [{ text: "1" }, { text: "2" }], choices: [], ending: "e" } } };
    expect([1, 2, 3].map((i) => entryTime(story, t, i))).toEqual([null, null, null]);
  });

  it("アイコンの色は id で決まる", () => {
    expect(avatarColor("navi")).toBe(avatarColor("navi"));
    expect(avatarColor("navi")).toMatch(/^#[0-9a-f]{6}$/);
  });
});
