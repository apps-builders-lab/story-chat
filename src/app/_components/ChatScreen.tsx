"use client";

import {
  ChatContainer,
  ConversationHeader,
  MainContainer,
  Message,
  MessageInput,
  MessageList,
  MessageSeparator,
} from "@chatscope/chat-ui-kit-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { currentChoices, type Playthrough, type TranscriptEntry } from "../../lib/engine/index.ts";
import type { Story } from "../../lib/schema.ts";
import { isCharaSwitch, revealSteps } from "./reveal.ts";

type Props = {
  story: Story;
  play: Playthrough;
  /** 画面を開いた時点で表示済みとみなす件数。再開時は全件にして、履歴を動かさない */
  initialShown: number;
  onChoose: (choiceId: string) => void;
  onEnding: () => void;
};

type Bubble = { key: string; direction: "incoming" | "outgoing"; text: string; animate: boolean; read: boolean };
type Row =
  | { kind: "bubble"; bubble: Bubble }
  | { kind: "separator"; key: string; label: string; animate: boolean };

function toRows(transcript: TranscriptEntry[], animateFrom: number, readUpTo: number): Row[] {
  const rows: Row[] = [];
  transcript.forEach((e, i) => {
    const animate = i >= animateFrom;
    if (e.kind === "chapter") {
      // 会話相手が切り替わる位置にだけ区切りを入れる(吹き出しには話者名を付けない)
      if (isCharaSwitch(transcript, i)) {
        rows.push({ kind: "separator", key: `sep-${i}`, label: e.charaName, animate });
      }
    } else {
      rows.push({
        kind: "bubble",
        bubble: {
          key: `msg-${i}`,
          direction: e.kind === "line" ? "incoming" : "outgoing",
          text: e.text,
          animate,
          read: e.kind === "choice" && i < readUpTo,
        },
      });
    }
  });
  return rows;
}

function position(rows: Row[], i: number): "single" | "first" | "normal" | "last" {
  const dir = (r: Row | undefined) => (r?.kind === "bubble" ? r.bubble.direction : null);
  const self = dir(rows[i]);
  const samePrev = dir(rows[i - 1]) === self;
  const sameNext = dir(rows[i + 1]) === self;
  if (samePrev && sameNext) return "normal";
  if (samePrev) return "last";
  if (sameNext) return "first";
  return "single";
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 入力欄の代わりに置く選択肢のチップ列。chatscope の ChatContainer に MessageInput の位置として認識させる */
function ChoiceBar({ children }: { as?: unknown; children: ReactNode }) {
  return (
    <div className="sc-choices" role="group" aria-label="選択肢">
      {children}
    </div>
  );
}

export function ChatScreen({ story, play, initialShown, onChoose, onEnding }: Props) {
  const { transcript } = play;
  // shown: 表示済みの件数、step: 次の entry の段取りの何段目か、readUpTo: これより前の読者の吹き出しは既読
  const [progress, setProgress] = useState({ shown: initialShown, step: 0, readUpTo: initialShown });
  // 動かすのはこの画面を開いてから届いた発言だけ
  const [animateFrom] = useState(initialShown);
  const { shown, step, readUpTo } = progress;
  const done = shown >= transcript.length;

  useEffect(() => {
    if (progress.shown >= transcript.length) return;
    if (prefersReducedMotion()) {
      setProgress({ shown: transcript.length, step: 0, readUpTo: transcript.length });
      return;
    }
    const steps = revealSteps(transcript, progress.shown);
    const current = steps[progress.step] ?? steps[steps.length - 1]!;
    const timer = window.setTimeout(() => {
      setProgress((p) =>
        current.action === "read"
          ? { ...p, step: p.step + 1, readUpTo: p.shown }
          : { shown: p.shown + 1, step: 0, readUpTo: p.readUpTo },
      );
    }, current.delay);
    return () => window.clearTimeout(timer);
  }, [progress, transcript]);

  const typing = !done && (revealSteps(transcript, shown)[step]?.typing ?? false);
  const visible = transcript.slice(0, shown);
  const rows = toRows(visible, animateFrom, readUpTo);

  // ヘッダの名前は、区切りが届いた時点で切り替える
  const lastChapter = [...visible].reverse().find((e) => e.kind === "chapter");
  const charaName = lastChapter?.kind === "chapter" ? lastChapter.charaName : "";
  const choices = currentChoices(story, play.state);

  // 待ち時間を飛ばしたい読者のために、一覧を押すと残りをすぐ表示する
  const skip = () => {
    if (!done) setProgress({ shown: transcript.length, step: 0, readUpTo: transcript.length });
  };

  return (
    <main className="sc-shell">
      <div className="sc-chat sc-theme sc-screen-enter">
        <MainContainer>
          <ChatContainer>
            <ConversationHeader>
              <ConversationHeader.Content
                userName={
                  <span key={charaName} className="sc-fade-in">
                    {charaName}
                  </span>
                }
                info={
                  typing ? (
                    <span key="typing" className="sc-typing">
                      入力中…
                    </span>
                  ) : (
                    <span key="title" className="sc-fade-in">
                      {story.index.meta.title}
                    </span>
                  )
                }
              />
            </ConversationHeader>
            <MessageList scrollBehavior="smooth" onClick={skip}>
              {rows.map((row, i) =>
                row.kind === "separator" ? (
                  <MessageSeparator key={row.key} className={row.animate ? "sc-enter-separator" : undefined}>
                    {row.label}
                  </MessageSeparator>
                ) : (
                  <Message
                    key={row.bubble.key}
                    className={
                      [row.bubble.animate && "sc-enter", row.bubble.read && "sc-read", row.bubble.read && row.bubble.animate && "sc-read-enter"]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    model={{ direction: row.bubble.direction, position: position(rows, i) }}
                  >
                    {/* 既定の html 表示はプレイヤー名をHTMLとして解釈するため、テキスト表示を使う */}
                    <Message.TextContent text={row.bubble.text} />
                  </Message>
                ),
              )}
            </MessageList>
            <ChoiceBar as={MessageInput}>
              {!done
                ? null
                : play.state.ending !== null
                  ? (
                    <button type="button" className="sc-chip sc-chip-ending sc-chip-enter" onClick={onEnding}>
                      結末へ進む
                    </button>
                  )
                  : choices.map((c, i) => (
                    <button
                      key={`${play.state.chapterId}-${c.id}`}
                      type="button"
                      className="sc-chip sc-chip-enter"
                      style={{ "--sc-i": i } as CSSProperties}
                      onClick={() => onChoose(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
            </ChoiceBar>
          </ChatContainer>
        </MainContainer>
      </div>
    </main>
  );
}