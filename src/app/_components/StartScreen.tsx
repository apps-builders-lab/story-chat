"use client";

import { useState, type FormEvent } from "react";
import type { LoadResult } from "../../lib/save.ts";
import type { Story } from "../../lib/schema.ts";

export const NAME_MAX_LENGTH = 20;

type Props = {
  story: Story;
  saved: LoadResult | null;
  onStart: (playerName: string) => void;
  onResume: () => void;
};

export function StartScreen({ story, saved, onStart, onResume }: Props) {
  const [name, setName] = useState("");
  const trimmed = name.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (trimmed) onStart(trimmed);
  };

  return (
    <main className="sc-shell">
      <section className="sc-panel">
        <h1 className="sc-title">{story.index.meta.title}</h1>
        <form onSubmit={submit} className="sc-form">
          <label htmlFor="player-name" className="sc-label">
            あなたの名前を入力してください
          </label>
          <input
            id="player-name"
            className="sc-input"
            value={name}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="off"
            placeholder="名前"
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="sc-button sc-button-primary" disabled={!trimmed}>
            はじめから読む
          </button>
        </form>

        {saved?.status === "ok" && (
          <div className="sc-resume">
            <button type="button" className="sc-button" onClick={onResume}>
              つづきから読む({saved.play.state.playerName})
            </button>
          </div>
        )}
        {saved?.status === "invalid" && (
          <p className="sc-notice" role="status">
            セーブデータを読み込めませんでした。{saved.reason}
          </p>
        )}
      </section>
    </main>
  );
}