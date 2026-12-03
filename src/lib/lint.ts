import type { Story } from "./schema.ts";

// 構造lint。スキーマ検証を通った作品に対して、ファイルをまたぐ整合性を検査する

export type LintCode =
  | "duplicate-id"
  | "chapter-id-mismatch"
  | "undefined-chapter"
  | "undefined-chara"
  | "undefined-ending"
  | "undefined-flag"
  | "ending-mismatch"
  | "dead-end"
  | "ending-has-choices"
  | "multiple-parents"
  | "first-chapter-has-parent"
  | "unreachable-chapter"
  | "unreachable-ending";

export type LintIssue = { code: LintCode; message: string };

function duplicates(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

export function lintStory(story: Story): LintIssue[] {
  const { index } = story;
  const issues: LintIssue[] = [];
  const add = (code: LintCode, message: string) => issues.push({ code, message });

  const chapterIds = new Set(index.chapters.map((c) => c.id));
  const charaIds = new Set(index.characters.map((c) => c.id));
  const endingIds = new Map(index.endings.map((e) => [e.id, e.chapter]));
  const flagNames = new Set(index.flags);

  // id の重複
  const dupGroups: [string, string[]][] = [
    ["キャラ", index.characters.map((c) => c.id)],
    ["章", index.chapters.map((c) => c.id)],
    ["エンディング", index.endings.map((e) => e.id)],
    ["フラグ", index.flags],
  ];
  for (const [label, ids] of dupGroups) {
    for (const id of duplicates(ids)) add("duplicate-id", `索引の${label}id「${id}」が重複しています`);
  }

  // 開始章
  if (!chapterIds.has(index.firstChapter)) {
    add("undefined-chapter", `開始章「${index.firstChapter}」が索引の章一覧にありません`);
  }

  // 章ごとの参照
  // 同じ章から同じ行き先への複数の選択肢は合流ではないので、親は章単位で数える
  const parents = new Map<string, Set<string>>();
  for (const id of chapterIds) {
    const chapter = story.chapters[id];
    if (!chapter) {
      add("undefined-chapter", `章「${id}」のデータが読み込まれていません`);
      continue;
    }
    if (chapter.id !== id) {
      add("chapter-id-mismatch", `索引の章「${id}」のファイルに書かれた id が「${chapter.id}」になっています`);
    }
    if (!charaIds.has(chapter.chara)) {
      add("undefined-chara", `章「${id}」の会話相手「${chapter.chara}」がキャラ一覧にありません`);
    }
    if (chapter.ending !== null) {
      const endingChapter = endingIds.get(chapter.ending);
      if (endingChapter === undefined) {
        add("undefined-ending", `章「${id}」のエンディング「${chapter.ending}」がエンディング一覧にありません`);
      } else if (endingChapter !== id) {
        add("ending-mismatch", `エンディング「${chapter.ending}」は一覧では章「${endingChapter}」ですが、章「${id}」が名乗っています`);
      }
      if (chapter.choices.length > 0) {
        add("ending-has-choices", `エンディング章「${id}」に選択肢があります(エンディング章では選択肢を空にしてください)`);
      }
    } else if (chapter.choices.length === 0) {
      add("dead-end", `章「${id}」はエンディングではないのに選択肢がありません`);
    }

    for (const dup of duplicates(chapter.choices.map((c) => c.id))) {
      add("duplicate-id", `章「${id}」の選択肢id「${dup}」が重複しています`);
    }
    for (const choice of chapter.choices) {
      if (!chapterIds.has(choice.to)) {
        add("undefined-chapter", `章「${id}」の選択肢「${choice.id}」の行き先「${choice.to}」が章一覧にありません`);
      } else {
        parents.set(choice.to, (parents.get(choice.to) ?? new Set()).add(id));
      }
      for (const flag of choice.set ?? []) {
        if (!flagNames.has(flag)) {
          add("undefined-flag", `章「${id}」の選択肢「${choice.id}」が立てるフラグ「${flag}」が索引の flags にありません`);
        }
      }
    }
  }

  // エンディング一覧側の参照
  for (const ending of index.endings) {
    if (!chapterIds.has(ending.chapter)) {
      add("undefined-chapter", `エンディング「${ending.id}」の章「${ending.chapter}」が章一覧にありません`);
      continue;
    }
    const chapter = story.chapters[ending.chapter];
    if (chapter && chapter.ending !== ending.id) {
      add("ending-mismatch", `エンディング「${ending.id}」の章「${ending.chapter}」の ending が「${chapter.ending ?? "null"}」になっています`);
    }
  }

  // 親の数(章は合流しない)
  for (const [id, fromSet] of parents) {
    const from = [...fromSet].join("」「");
    if (id === index.firstChapter) {
      add("first-chapter-has-parent", `開始章「${id}」へ戻る選択肢があります(章「${from}」から)`);
    } else if (fromSet.size > 1) {
      add("multiple-parents", `章「${id}」に複数の親があります(章「${from}」から。章は合流できません)`);
    }
  }

  // 到達性
  const reached = new Set<string>();
  if (chapterIds.has(index.firstChapter)) {
    const queue = [index.firstChapter];
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (reached.has(id)) continue;
      reached.add(id);
      for (const c of story.chapters[id]?.choices ?? []) if (chapterIds.has(c.to)) queue.push(c.to);
    }
  }
  for (const id of chapterIds) {
    if (!reached.has(id)) add("unreachable-chapter", `章「${id}」には開始章から到達できません`);
  }
  for (const ending of index.endings) {
    if (chapterIds.has(ending.chapter) && !reached.has(ending.chapter)) {
      add("unreachable-ending", `エンディング「${ending.id}」(章「${ending.chapter}」)には開始章から到達できません`);
    }
  }

  return issues;
}
