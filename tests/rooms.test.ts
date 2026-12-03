import path from "node:path";
import { describe, expect, it } from "vitest";
import { replay } from "../src/lib/engine/index.ts";
import { loadStoryDir } from "../src/lib/story-files.ts";
import { canDeliver, roomOf, skipTarget, summarizeRooms } from "../src/app/_components/rooms.ts";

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