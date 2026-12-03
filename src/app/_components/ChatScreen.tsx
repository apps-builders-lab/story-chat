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
import { isCharaSwitch, revealDelay } from "./reveal.ts";

type Props = {
  story: Story;
  play: Playthrough;
  /** 画面を開いた時点で表示済みとみなす件数。再開時は全件にして、履歴を動かさない */
  initialShown: number;
  onChoose: (choiceId: string) => void;
  onEnding: () => void;
};

type Bubble = { key: string; direction: "incoming" | "outgoing"; text: string; animate: boolean };
type Row =
  | { kind: "bubble"; bubble: Bubble }
  | { kind: "separator"; key: string; label: string; animate: boolean };

function toRows(transcript: TranscriptEntry[], animateFrom: number): Row[] {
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
        bubble: { key: `msg-${i}`, direction: e.kind === "line" ? "incoming" : "outgoing", text: e.text, animate },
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
  const [shown, setShown] = useState(initialShown);
  // 動かすのはこの画面を開いてから届いた発言だけ
  const [animateFrom] = useState(initialShown);

  useEffect(() => {
    if (shown >= transcript.length) return;
    if (prefersReducedMotion()) {
      setShown(transcript.length);
      return;
    }
    const timer = window.setTimeout(() => setShown((s) => s + 1), revealDelay(transcript, shown));
    return () => window.clearTimeout(timer);
  }, [shown, transcript]);

  const visible = transcript.slice(0, shown);
  const done = shown >= transcript.length;
  const rows = toRows(visible, animateFrom);

  // ヘッダの名前は、区切りが届いた時点で切り替える
  const lastChapter = [...visible].reverse().find((e) => e.kind === "chapter");
  const charaName = lastChapter?.kind === "chapter" ? lastChapter.charaName : "";
  const choices = currentChoices(story, play.state);

  // 待ち時間を飛ばしたい読者のために、一覧を押すと残りをすぐ表示する
  const skip = () => {
    if (!done) setShown(transcript.length);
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
                info={story.index.meta.title}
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
                    className={row.bubble.animate ? "sc-enter" : undefined}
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