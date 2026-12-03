import type { Chapter, Story, StoryIndex } from "../src/lib/schema.ts";

/** 検査用の最小作品。ch1 から分岐して ed_a(ch2)と ed_b(ch4)に至る */
export function miniStory(): Story {
  const index: StoryIndex = {
    formatVersion: 1,
    engine: "scripted",
    meta: { title: "検査用" },
    characters: [
      { id: "a", name: "あおい" },
      { id: "b", name: "ベニ" },
    ],
    firstChapter: "ch1",
    chapters: [
      { id: "ch1", file: "chapters/ch1.json" },
      { id: "ch2", file: "chapters/ch2.json" },
      { id: "ch3", file: "chapters/ch3.json" },
      { id: "ch4", file: "chapters/ch4.json" },
    ],
    endings: [
      { id: "ed_a", chapter: "ch2" },
      { id: "ed_b", chapter: "ch4" },
    ],
    flags: ["f_left", "f_right"],
  };
  const chapters: Record<string, Chapter> = {
    ch1: {
      id: "ch1",
      chara: "a",
      lines: [{ text: "こんにちは、%name%。" }, { text: "どっちに行く?" }],
      choices: [
        { id: "left", label: "左へ", to: "ch2", set: ["f_left"] },
        { id: "right", label: "%name%は右へ", to: "ch3", set: ["f_right"] },
      ],
      ending: null,
    },
    ch2: { id: "ch2", chara: "b", lines: [{ text: "左の終わり。" }], choices: [], ending: "ed_a" },
    ch3: {
      id: "ch3",
      chara: "b",
      lines: [{ text: "右だね、%name%。%name%!" }],
      choices: [{ id: "go", label: "進む", to: "ch4" }],
      ending: null,
    },
    ch4: { id: "ch4", chara: "a", lines: [{ text: "右の終わり。" }], choices: [], ending: "ed_b" },
  };
  return { index, chapters };
}

/** 作品を壊して lint の指摘を確かめるための複製 */
export function cloneStory(story: Story): Story {
  return structuredClone(story);
}
