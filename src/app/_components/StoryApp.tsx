"use client";

import { useEffect, useState } from "react";
import { choose, startPlay, type Playthrough } from "../../lib/engine/index.ts";
import { clearSave, readSave, writeSave, type LoadResult } from "../../lib/save.ts";
import type { Story } from "../../lib/schema.ts";
import { ChatScreen } from "./ChatScreen.tsx";
import { EndingScreen } from "./EndingScreen.tsx";
import { StartScreen } from "./StartScreen.tsx";

export type StoryEntry = { slug: string; story: Story };

type Phase =
  | { kind: "start" }
  | { kind: "chat"; play: Playthrough; initialShown: number }
  | { kind: "ending"; play: Playthrough };

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readAllSaves(stories: StoryEntry[]): Record<string, LoadResult> {
  const s = storage();
  return Object.fromEntries(stories.map((e) => [e.slug, s ? readSave(s, e.story) : { status: "none" }]));
}

export function StoryApp({ stories }: { stories: StoryEntry[] }) {
  const [slug, setSlug] = useState(stories[0]?.slug ?? "");
  const [phase, setPhase] = useState<Phase>({ kind: "start" });
  // localStorage はブラウザにしか無いため、セーブの読み込みはマウント後に行う
  const [saves, setSaves] = useState<Record<string, LoadResult> | null>(null);

  useEffect(() => {
    setSaves(readAllSaves(stories));
  }, [stories]);

  const entry = stories.find((e) => e.slug === slug) ?? stories[0];
  if (!entry) return null;
  const { story } = entry;

  const persist = (play: Playthrough) => {
    const s = storage();
    if (!s) return;
    try {
      writeSave(s, story, play.state);
    } catch {
      // 保存できなくても読み進められるようにする
    }
  };

  const startNew = (playerName: string) => {
    const s = storage();
    if (s) clearSave(s, story);
    const play = startPlay(story, playerName);
    persist(play);
    setPhase({ kind: "chat", play, initialShown: 0 });
  };

  // 再開時は履歴を一度に出し、動かさない
  const resume = () => {
    const saved = saves?.[slug];
    if (saved?.status === "ok") {
      setPhase({ kind: "chat", play: saved.play, initialShown: saved.play.transcript.length });
    }
  };

  const onChoose = (choiceId: string) => {
    if (phase.kind !== "chat") return;
    const play = choose(story, phase.play, choiceId);
    persist(play);
    setPhase({ kind: "chat", play, initialShown: phase.initialShown });
  };

  const backToStart = () => {
    setSaves(readAllSaves(stories));
    setPhase({ kind: "start" });
  };

  switch (phase.kind) {
    case "start":
      return (
        <StartScreen
          stories={stories}
          selected={entry.slug}
          saves={saves}
          onSelect={setSlug}
          onStart={startNew}
          onResume={resume}
        />
      );
    case "chat":
      return (
        <ChatScreen
          story={story}
          play={phase.play}
          initialShown={phase.initialShown}
          onChoose={onChoose}
          onEnding={() => setPhase({ kind: "ending", play: phase.play })}
        />
      );
    case "ending":
      return <EndingScreen story={story} play={phase.play} onRestart={backToStart} />;
  }
}