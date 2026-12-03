import path from "node:path";
import { describe, expect, it } from "vitest";
import { replay, type Action } from "../src/lib/engine/index.ts";
import { lintStory } from "../src/lib/lint.ts";
import { loadStoryDir } from "../src/lib/story-files.ts";

// 録画再生テスト: 行動列を流し込み、表示行・%name%置換・フラグ・到達エンディングを期待値と照合する

const story = loadStoryDir(path.resolve(import.meta.dirname, "../src/stories/sample"));
const NAME = "ハル";

function texts(actions: Action[]) {
  return replay(story, NAME, actions).transcript.map((e) =>
    e.kind === "chapter" ? `# ${e.charaName}` : e.kind === "choice" ? `> ${e.text}` : e.text,
  );
}

const ROUTE_MOON: Action[] = [
  { chapter: "ch1", choice: "c1" },
  { chapter: "ch2", choice: "c1" },
  { chapter: "ch3", choice: "c1" },
];

const ROUTE_RETURN: Action[] = [
  { chapter: "ch1", choice: "c2" },
  { chapter: "ch2", choice: "c1" },
  { chapter: "ch3", choice: "c2" },
];

describe("サンプル作品", () => {
  it("構造lintの指摘が無い", () => {
    expect(lintStory(story)).toEqual([]);
  });

  it("CLAUDE.md §7 の要件を満たす", () => {
    const chapters = Object.values(story.chapters);
    expect(chapters.length).toBeGreaterThanOrEqual(4);
    expect(story.index.endings).toHaveLength(2);
    expect(story.index.characters).toHaveLength(2);
    expect(new Set(chapters.map((c) => c.chara)).size).toBe(2);
    expect(chapters.some((c) => c.lines.some((l) => l.text.includes("%name%")))).toBe(true);
    expect(chapters.some((c) => c.choices.some((ch) => (ch.set ?? []).length > 0))).toBe(true);
  });

  it("経路A: 確かめに行くと ed_moon に至る", () => {
    const { state } = replay(story, NAME, ROUTE_MOON);
    expect(state.ending).toBe("ed_moon");
    expect(state.chapterId).toBe("ch4");
    expect(state.flags).toEqual(["flag_asked_kai", "flag_curious", "flag_promise"]);
    expect(texts(ROUTE_MOON)).toEqual([
      "# みら",
      "ハル、まだ起きてる?",
      "ごめんね、こんな時間に。どうしても話したくて。",
      "今日の放課後、図書室で本を返そうとしたらね、古い詩集から栞がひらりと落ちてきたの。",
      "青い紙でできた、手作りっぽい栞。",
      "それでね……裏に書いてあったの。「ハルへ」って。",
      "ハルの名前だよ。字もちょっと似てる気がする。",
      "> 本当に? 見せて",
      "# みら",
      "わたしも最初はそう思った。でも、紙がすごく古いの。端っこが日に焼けて、色があせてる。",
      "表には小さな字で、こう書いてあった。",
      "「満月の夜、三階の窓から時計塔を見て」",
      "ねえ、今夜ってちょうど満月なんだよ。偶然にしてはできすぎてない?",
      "図書委員のカイ先輩なら、何か知ってるかも。先輩、図書室の古い記録にくわしいから。",
      "ハルから聞いてみてくれる? わたし、先輩とはあんまり話したことなくて。",
      "> わかった、先輩に聞いてみる",
      "# カイ先輩",
      "ハルか。どうした、こんな夜に。",
      "青い栞? ……ああ、それはたぶん「月の栞」だな。",
      "昔の図書委員が始めた習わしだよ。卒業する生徒が、まだ会ったことのない後輩にあてて、本の中に栞を残していくんだ。",
      "名前が同じなのは、偶然かもしれないし、そうじゃないかもしれない。記録を調べれば、書いた人はわかると思う。",
      "それと、三階の窓の話。満月の夜は、時計塔の文字盤に月の光が当たって、昼間は見えない模様が浮かぶって言われてる。",
      "確かめに行くのもいいし、栞を僕に預けて、持ち主を探すのでもいい。ハルが決めなよ。",
      "> みらと一緒に確かめに行きます",
      "# みら",
      "ハル、先に着いちゃった。三階の窓の前で待ってるね。守衛さんが十分だけならって、入れてくれたよ。",
      "早く来て、雲が切れてきた……あっ。",
      "見えた! 時計塔の文字盤に、白い線が浮かんでる。",
      "あれ、字だ。「ここで待ってる」って読める。",
      "きっと、栞を書いた人も、この窓から同じ月を見てたんだね。",
      "ねえハル、来年の満月も、またここで一緒に見よう。約束だよ。",
    ]);
  });

  it("経路B: 栞を預けると ed_return に至る", () => {
    const { state } = replay(story, NAME, ROUTE_RETURN);
    expect(state.ending).toBe("ed_return");
    expect(state.chapterId).toBe("ch5");
    expect(state.flags).toEqual(["flag_asked_kai", "flag_doubt", "flag_entrusted"]);
    const out = texts(ROUTE_RETURN);
    expect(out[7]).toBe("> 誰かのいたずらじゃない?");
    expect(out.slice(-8)).toEqual([
      "> 栞は先輩に預けます",
      "# カイ先輩",
      "預かった栞のこと、記録で調べてみたよ。",
      "二十年前の図書委員に、ハルと同じ名前の人がいた。いまはこの町で小さな本屋をやってるらしい。",
      "電話で話したら、すごく驚いてた。卒業の日に、未来の自分に向けて書いた栞なんだって。",
      "「同じ名前の後輩が見つけてくれたなら、その子にあげてほしい」ってさ。",
      "だから、この栞はハルのものだ。明日、図書室で渡すよ。",
      "それと、よかったら図書委員にならないか? 次の栞を書くのは、ハルかもしれない。",
    ]);
    expect(out.join("\n")).not.toContain("%name%");
  });

  it("同じ行動列は何度再生しても同じ結果になる", () => {
    for (const route of [ROUTE_MOON, ROUTE_RETURN]) {
      const first = replay(story, NAME, route);
      for (let i = 0; i < 3; i++) expect(replay(story, NAME, route)).toEqual(first);
    }
  });
});
