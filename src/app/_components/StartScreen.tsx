"use client";

import { useState, type FormEvent } from "react";
import type { LoadResult } from "../../lib/save.ts";
import type { StoryEntry } from "./StoryApp.tsx";

export const NAME_MAX_LENGTH = 20;

type Props = {
  stories: StoryEntry[];
  selected: string;
  saves: Record<string, LoadResult> | null;
  onSelect: (slug: string) => void;
  onStart: (playerName: string) => void;
  onResume: () => void;
};

export function StartScreen({ stories, selected, saves, onSelect, onStart, onResume }: Props) {
  const [name, setName] = useState("");
  const trimmed = name.trim();
  const saved = saves?.[selected] ?? null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (trimmed) onStart(trimmed);
  };

  return (
    <main className="sc-shell">
      <section className="sc-panel">
        <h1 className="sc-title">読む物語を選んでください</h1>
        <div className="sc-picker" role="group" aria-label="作品">
          {stories.map(({ slug, story }) => (
            <button
              key={slug}
              type="button"
              className="sc-pick"
              aria-pressed={slug === selected}
              onClick={() => onSelect(slug)}
            >
              <span>{story.index.meta.title}</span>
              {saves?.[slug]?.status === "ok" && <span className="sc-pick-badge">つづきあり</span>}
            </button>
          ))}
        </div>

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
