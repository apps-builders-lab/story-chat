import type { Chapter, Story } from "../schema.ts";

// 完全スクリプト方式の再生器。純関数のみで、同じ行動列からは常に同じ結果を返す

/** 行動列の1要素。どの章でどの選択肢を選んだか */
export type Action = { chapter: string; choice: string };

export type PlayState = {
  playerName: string;
  chapterId: string;
  /** 立っているフラグ。決定性のため常に昇順で重複なし */
  flags: string[];
  actions: Action[];
  /** エンディング章に着いたらそのエンディングid */
  ending: string | null;
};

export type TranscriptEntry =
  | { kind: "chapter"; chapterId: string; chara: string; charaName: string }
  | { kind: "line"; chapterId: string; text: string }
  | { kind: "choice"; chapterId: string; choiceId: string; text: string };

export type Playthrough = { state: PlayState; transcript: TranscriptEntry[] };

export type ChoiceView = { id: string; label: string };

export class ReplayError extends Error {
  readonly step: number;
  constructor(message: string, step: number) {
    super(message);
    this.name = "ReplayError";
    this.step = step;
  }
}

const NAME_TOKEN = "%name%";

export function substituteName(text: string, playerName: string): string {
  return text.replaceAll(NAME_TOKEN, playerName);
}

function getChapter(story: Story, id: string, step: number): Chapter {
  const chapter = Object.hasOwn(story.chapters, id) ? story.chapters[id] : undefined;
  if (!chapter) throw new ReplayError(`章「${id}」が見つかりません`, step);
  return chapter;
}

function enterChapter(story: Story, chapterId: string, playerName: string, step: number): TranscriptEntry[] {
  const chapter = getChapter(story, chapterId, step);
  const charaName = story.index.characters.find((c) => c.id === chapter.chara)?.name ?? chapter.chara;
  return [
    { kind: "chapter", chapterId, chara: chapter.chara, charaName },
    ...chapter.lines.map((l): TranscriptEntry => ({ kind: "line", chapterId, text: substituteName(l.text, playerName) })),
  ];
}

export function startPlay(story: Story, playerName: string): Playthrough {
  const chapterId = story.index.firstChapter;
  const chapter = getChapter(story, chapterId, 0);
  return {
    state: { playerName, chapterId, flags: [], actions: [], ending: chapter.ending },
    transcript: enterChapter(story, chapterId, playerName, 0),
  };
}

export function currentChoices(story: Story, state: PlayState): ChoiceView[] {
  if (state.ending !== null) return [];
  const chapter = getChapter(story, state.chapterId, state.actions.length);
  return chapter.choices.map((c) => ({ id: c.id, label: substituteName(c.label, state.playerName) }));
}

export function choose(story: Story, play: Playthrough, choiceId: string): Playthrough {
  const { state } = play;
  const step = state.actions.length;
  if (state.ending !== null) throw new ReplayError("エンディングに到達済みのため選択できません", step);
  const chapter = getChapter(story, state.chapterId, step);
  const choice = chapter.choices.find((c) => c.id === choiceId);
  if (!choice) throw new ReplayError(`章「${chapter.id}」に選択肢「${choiceId}」はありません`, step);

  const next = getChapter(story, choice.to, step);
  const flags = [...new Set([...state.flags, ...(choice.set ?? [])])].sort();
  return {
    state: {
      playerName: state.playerName,
      chapterId: choice.to,
      flags,
      actions: [...state.actions, { chapter: state.chapterId, choice: choiceId }],
      ending: next.ending,
    },
    transcript: [
      ...play.transcript,
      { kind: "choice", chapterId: state.chapterId, choiceId, text: substituteName(choice.label, state.playerName) },
      ...enterChapter(story, choice.to, state.playerName, step),
    ],
  };
}

/** 行動列を先頭から再生する。各行動の章が現在地と一致しなければ ReplayError */
export function replay(story: Story, playerName: string, actions: readonly Action[]): Playthrough {
  let play = startPlay(story, playerName);
  actions.forEach((action, step) => {
    if (action.chapter !== play.state.chapterId) {
      throw new ReplayError(
        `行動${step + 1}の章「${action.chapter}」が現在地「${play.state.chapterId}」と一致しません`,
        step,
      );
    }
    play = choose(story, play, action.choice);
  });
  return play;
}
