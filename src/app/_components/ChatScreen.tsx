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
import type { ReactNode } from "react";
import { currentChoices, type Playthrough, type TranscriptEntry } from "../../lib/engine/index.ts";
import type { Story } from "../../lib/schema.ts";

type Props = {
  story: Story;
  play: Playthrough;
  onChoose: (choiceId: string) => void;
  onEnding: () => void;
};

type Bubble = { key: string; direction: "incoming" | "outgoing"; text: string };
type Row = { kind: "bubble"; bubble: Bubble } | { kind: "separator"; key: string; label: string };

function toRows(transcript: TranscriptEntry[]): Row[] {
  const rows: Row[] = [];
  let lastChara: string | null = null;
  transcript.forEach((e, i) => {
    if (e.kind === "chapter") {
      // 会話相手が切り替わる位置にだけ区切りを入れる(吹き出しには話者名を付けない)
      if (lastChara !== null && lastChara !== e.chara) {
        rows.push({ kind: "separator", key: `sep-${i}`, label: e.charaName });
      }
      lastChara = e.chara;
    } else {
      rows.push({
        kind: "bubble",
        bubble: { key: `msg-${i}`, direction: e.kind === "line" ? "incoming" : "outgoing", text: e.text },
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

/** 入力欄の代わりに置く選択肢のチップ列。chatscope の ChatContainer に MessageInput の位置として認識させる */
function ChoiceBar({ children }: { as?: unknown; children: ReactNode }) {
  return (
    <div className="sc-choices" role="group" aria-label="選択肢">
      {children}
    </div>
  );
}

export function ChatScreen({ story, play, onChoose, onEnding }: Props) {
  const rows = toRows(play.transcript);
  const chapter = story.chapters[play.state.chapterId];
  const charaName = story.index.characters.find((c) => c.id === chapter?.chara)?.name ?? "";
  const choices = currentChoices(story, play.state);

  return (
    <main className="sc-shell">
      <div className="sc-chat sc-theme">
        <MainContainer>
          <ChatContainer>
            <ConversationHeader>
              <ConversationHeader.Content userName={charaName} info={story.index.meta.title} />
            </ConversationHeader>
            <MessageList>
              {rows.map((row, i) =>
                row.kind === "separator" ? (
                  <MessageSeparator key={row.key}>{row.label}</MessageSeparator>
                ) : (
                  <Message
                    key={row.bubble.key}
                    model={{ direction: row.bubble.direction, position: position(rows, i) }}
                  >
                    {/* 既定の html 表示はプレイヤー名をHTMLとして解釈するため、テキスト表示を使う */}
                    <Message.TextContent text={row.bubble.text} />
                  </Message>
                ),
              )}
            </MessageList>
            <ChoiceBar as={MessageInput}>
              {play.state.ending !== null ? (
                <button type="button" className="sc-chip sc-chip-ending" onClick={onEnding}>
                  結末へ進む
                </button>
              ) : (
                choices.map((c) => (
                  <button key={c.id} type="button" className="sc-chip" onClick={() => onChoose(c.id)}>
                    {c.label}
                  </button>
                ))
              )}
            </ChoiceBar>
          </ChatContainer>
        </MainContainer>
      </div>
    </main>
  );
}