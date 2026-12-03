import { describe, expect, it } from "vitest";
import { choose, currentChoices, replay, ReplayError, startPlay, substituteName } from "../src/lib/engine/index.ts";
import { miniStory } from "./helpers.ts";

const story = miniStory();

describe("再生器(最小作品)", () => {
  it("%name% をすべて置換する", () => {
    expect(substituteName("%name%と%name%", "ユウ")).toBe("ユウとユウ");
    expect(substituteName("置換なし", "ユウ")).toBe("置換なし");
  });

  it("開始時は開始章の行を順に表示し、選択肢を出す", () => {
    const play = startPlay(story, "ユウ");
    expect(play.state).toEqual({ playerName: "ユウ", chapterId: "ch1", flags: [], actions: [], ending: null });
    expect(play.transcript).toEqual([
      { kind: "chapter", chapterId: "ch1", chara: "a", charaName: "あおい" },
      { kind: "line", chapterId: "ch1", text: "こんにちは、ユウ。" },
      { kind: "line", chapterId: "ch1", text: "どっちに行く?" },
    ]);
    expect(currentChoices(story, play.state)).toEqual([
      { id: "left", label: "左へ" },
      { id: "right", label: "ユウは右へ" },
    ]);
  });

  it("選択で読者の吹き出しを残し、フラグを立て、次の章へ進む", () => {
    const play = choose(story, startPlay(story, "ユウ"), "right");
    expect(play.state.chapterId).toBe("ch3");
    expect(play.state.flags).toEqual(["f_right"]);
    expect(play.state.actions).toEqual([{ chapter: "ch1", choice: "right" }]);
    expect(play.transcript.slice(3)).toEqual([
      { kind: "choice", chapterId: "ch1", choiceId: "right", text: "ユウは右へ" },
      { kind: "chapter", chapterId: "ch3", chara: "b", charaName: "ベニ" },
      { kind: "line", chapterId: "ch3", text: "右だね、ユウ。ユウ!" },
    ]);
  });

  it("エンディング章に着くと ending が立ち、選択肢は空になる", () => {
    const play = replay(story, "ユウ", [{ chapter: "ch1", choice: "left" }]);
    expect(play.state.ending).toBe("ed_a");
    expect(currentChoices(story, play.state)).toEqual([]);
  });

  it("存在しない選択肢や章の食い違いは ReplayError になる", () => {
    expect(() => replay(story, "ユウ", [{ chapter: "ch1", choice: "nope" }])).toThrow(ReplayError);
    expect(() => replay(story, "ユウ", [{ chapter: "ch3", choice: "go" }])).toThrow(ReplayError);
    const ended = replay(story, "ユウ", [{ chapter: "ch1", choice: "left" }]);
    expect(() => choose(story, ended, "left")).toThrow(ReplayError);
  });

  it("再生は決定的で、入力を書き換えない", () => {
    const actions = [
      { chapter: "ch1", choice: "right" },
      { chapter: "ch3", choice: "go" },
    ];
    const frozen = structuredClone(actions);
    const a = replay(story, "ユウ", actions);
    const b = replay(story, "ユウ", actions);
    expect(a).toEqual(b);
    expect(actions).toEqual(frozen);
    expect(a.state.ending).toBe("ed_b");
  });
});
