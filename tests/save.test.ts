import { describe, expect, it } from "vitest";
import { choose, startPlay } from "../src/lib/engine/index.ts";
import { clearSave, readSave, SAVE_VERSION, saveKey, writeSave, type SaveStorage } from "../src/lib/save.ts";
import { miniStory } from "./helpers.ts";

function memoryStorage(): SaveStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const story = miniStory();

describe("簡易セーブ", () => {
  it("保存が無ければ none", () => {
    expect(readSave(memoryStorage(), story)).toEqual({ status: "none" });
  });

  it("行動列とスナップショットをバージョン付きで保存し、再生で復元する", () => {
    const storage = memoryStorage();
    const play = choose(story, startPlay(story, "ユウ"), "right");
    writeSave(storage, story, play.state);

    const raw = JSON.parse(storage.data.get(saveKey(story))!);
    expect(raw).toEqual({
      saveVersion: SAVE_VERSION,
      storyTitle: "検査用",
      playerName: "ユウ",
      actions: [{ chapter: "ch1", choice: "right" }],
      snapshot: { chapterId: "ch3", flags: ["f_right"], ending: null },
    });

    const loaded = readSave(storage, story);
    expect(loaded).toEqual({ status: "ok", play });
  });

  it("バージョン違いや壊れたデータは invalid", () => {
    const storage = memoryStorage();
    writeSave(storage, story, startPlay(story, "ユウ").state);
    const raw = JSON.parse(storage.data.get(saveKey(story))!);

    storage.setItem(saveKey(story), JSON.stringify({ ...raw, saveVersion: 999 }));
    expect(readSave(storage, story).status).toBe("invalid");

    storage.setItem(saveKey(story), "{not json");
    expect(readSave(storage, story).status).toBe("invalid");
  });

  it("再生結果がスナップショットと食い違えば invalid", () => {
    const storage = memoryStorage();
    writeSave(storage, story, choose(story, startPlay(story, "ユウ"), "right").state);
    const raw = JSON.parse(storage.data.get(saveKey(story))!);
    storage.setItem(saveKey(story), JSON.stringify({ ...raw, snapshot: { ...raw.snapshot, flags: ["f_left"] } }));
    expect(readSave(storage, story).status).toBe("invalid");
  });

  it("再生できない行動列は invalid", () => {
    const storage = memoryStorage();
    writeSave(storage, story, startPlay(story, "ユウ").state);
    const raw = JSON.parse(storage.data.get(saveKey(story))!);
    storage.setItem(saveKey(story), JSON.stringify({ ...raw, actions: [{ chapter: "ch1", choice: "nope" }] }));
    expect(readSave(storage, story).status).toBe("invalid");
  });

  it("clearSave で消える", () => {
    const storage = memoryStorage();
    writeSave(storage, story, startPlay(story, "ユウ").state);
    clearSave(storage, story);
    expect(readSave(storage, story)).toEqual({ status: "none" });
  });
});
