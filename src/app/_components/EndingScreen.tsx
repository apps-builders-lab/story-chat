"use client";

import type { Playthrough } from "../../lib/engine/index.ts";
import type { Story } from "../../lib/schema.ts";

type Props = { story: Story; play: Playthrough; onRestart: () => void };

export function EndingScreen({ story, play, onRestart }: Props) {
  const { endings } = story.index;
  // エンディングに表示名の項目は無いため、索引の並び順の番号で示す
  const number = endings.findIndex((e) => e.id === play.state.ending) + 1;

  return (
    <main className="sc-shell">
      <section className="sc-panel sc-ending">
        <p className="sc-ending-kicker">{story.index.meta.title}</p>
        <h1 className="sc-title">おわり</h1>
        <p className="sc-ending-label">
          エンディング {number} / {endings.length}
        </p>
        <button type="button" className="sc-button sc-button-primary" onClick={onRestart}>
          タイトルへ戻る
        </button>
      </section>
    </main>
  );
}
