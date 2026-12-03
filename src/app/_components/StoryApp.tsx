"use client";

import { useEffect, useState } from "react";
import { choose, startPlay, type Playthrough } from "../../lib/engine/index.ts";
import { clearSave, readSave, writeSave, type LoadResult } from "../../lib/save.ts";
import type { Story } from "../../lib/schema.ts";
import { ChatScreen } from "./ChatScreen.tsx";
import { EndingScreen } from "./EndingScreen.tsx";
import { StartScreen } from "./StartScreen.tsx";

type Phase =
  | { kind: "start" }
  | { kind: "chat"; play: Playthrough }
  | { kind: "ending"; play: Playthrough };

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function StoryApp({ story }: { story: Story }) {
  const [phase, setPhase] = useState<Phase>({ kind: "start" });
  // localStorage はブラウザにしか無いため、セーブの読み込みはマウント後に行う
  const [saved, setSaved] = useState<LoadResult | null>(null);

  useEffect(() => {
    const s = storage();
    setSaved(s ? readSave(s, story) : { status: "none" });
  }, [story]);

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
    setPhase({ kind: "chat", play });
  };

  const resume = () => {
    if (saved?.status === "ok") setPhase({ kind: "chat", play: saved.play });
  };

  const onChoose = (choiceId: string) => {
    if (phase.kind !== "chat") return;
    const play = choose(story, phase.play, choiceId);
    persist(play);
    setPhase({ kind: "chat", play });
  };

  const backToStart = () => {
    const s = storage();
    setSaved(s ? readSave(s, story) : { status: "none" });
    setPhase({ kind: "start" });
  };

  switch (phase.kind) {
    case "start":
      return <StartScreen story={story} saved={saved} onStart={startNew} onResume={resume} />;
    case "chat":
      return (
        <ChatScreen
          story={story}
          play={phase.play}
          onChoose={onChoose}
          onEnding={() => setPhase({ kind: "ending", play: phase.play })}
        />
      );
    case "ending":
      return <EndingScreen story={story} play={phase.play} onRestart={backToStart} />;
  }
}