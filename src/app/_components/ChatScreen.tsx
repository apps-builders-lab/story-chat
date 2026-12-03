"use client";

import {
  Avatar,
  ChatContainer,
  Conversation,
  ConversationHeader,
  ConversationList,
  MainContainer,
  Message,
  MessageInput,
  MessageList,
  Sidebar,
} from "@chatscope/chat-ui-kit-react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { currentChoices, type Playthrough, type TranscriptEntry } from "../../lib/engine/index.ts";
import type { Story } from "../../lib/schema.ts";
import { revealSteps } from "./reveal.ts";
import { avatarColor, canDeliver, entryTime, roomOf, skipTarget, summarizeRooms, type SeenFrom } from "./rooms.ts";

type Props = {
  story: Story;
  /** キャラid から アイコン画像の data URL */
  icons: Record<string, string>;
  play: Playthrough;
  /** 画面を開いた時点で表示済みとみなす件数。再開時は全件にして、履歴を動かさない */
  initialShown: number;
  onChoose: (choiceId: string) => void;
  onEnding: () => void;
};

type Bubble = { key: string; direction: "incoming" | "outgoing"; text: string; time: string | null; animate: boolean; read: boolean };
type Banner = { key: number; room: string; name: string; text: string };

const BANNER_MS = 5000;

/** 開いている部屋の吹き出し。章の入口は部屋の切り替えで表すので吹き出しにしない */
function roomBubbles(story: Story, visible: TranscriptEntry[], room: string, animateFrom: number, readUpTo: number): Bubble[] {
  const bubbles: Bubble[] = [];
  visible.forEach((e, i) => {
    if (e.kind === "chapter" || roomOf(story, e) !== room) return;
    bubbles.push({
      key: `msg-${i}`,
      direction: e.kind === "line" ? "incoming" : "outgoing",
      text: e.text,
      time: entryTime(story, visible, i),
      animate: i >= animateFrom,
      read: e.kind === "choice" && i < readUpTo,
    });
  });
  return bubbles;
}

function position(bubbles: Bubble[], i: number): "single" | "first" | "normal" | "last" {
  const self = bubbles[i]?.direction;
  const samePrev = bubbles[i - 1]?.direction === self;
  const sameNext = bubbles[i + 1]?.direction === self;
  if (samePrev && sameNext) return "normal";
  if (samePrev) return "last";
  if (sameNext) return "first";
  return "single";
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function charaName(story: Story, chara: string): string {
  return story.index.characters.find((c) => c.id === chara)?.name ?? chara;
}

/**
 * 丸いアイコン。画像が無いキャラは id から決まる色の丸にする。
 * chatscope は子要素の型で Avatar を見分けるため、部品にせず Avatar 要素をそのまま返す
 */
function charaAvatar(story: Story, icons: Record<string, string>, chara: string) {
  const name = charaName(story, chara);
  const src = icons[chara];
  if (src) return <Avatar src={src} name={name} className="sc-avatar" />;
  return (
    <Avatar name={name} className="sc-avatar">
      <span className="sc-avatar-fill" style={{ background: avatarColor(chara) }} role="img" aria-label={name} />
    </Avatar>
  );
}

/** chatscope の Conversation は div なので、キーボードでも開けるようにする */
function activateOnKey(open: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  };
}

/** 入力欄の代わりに置く選択肢のチップ列。chatscope の ChatContainer に MessageInput の位置として認識させる */
function ChoiceBar({ children }: { as?: unknown; children: ReactNode }) {
  return (
    <div className="sc-choices" role="group" aria-label="選択肢">
      {children}
    </div>
  );
}

export function ChatScreen({ story, icons, play, initialShown, onChoose, onEnding }: Props) {
  const { transcript } = play;
  // 返事を待っている部屋。読者が選べるのはこの部屋だけ
  const activeRoom = story.chapters[play.state.chapterId]?.chara ?? "";
  // shown: 表示済みの件数、step: 次の entry の段取りの何段目か、readUpTo: これより前の読者の吹き出しは既読
  const [progress, setProgress] = useState({ shown: initialShown, step: 0, readUpTo: initialShown });
  // null は一覧を見ている状態(狭い画面のみ)
  const [openRoom, setOpenRoom] = useState<string | null>(activeRoom);
  // 再開時は、それまでの発言を全部見たものとして扱う
  const [seenFrom, setSeenFrom] = useState<SeenFrom>(() =>
    Object.fromEntries(story.index.characters.map((c) => [c.id, initialShown])),
  );
  // 動かすのは、この部屋を開いてから届いた発言だけ
  const [animateFrom, setAnimateFrom] = useState(initialShown);
  const [banner, setBanner] = useState<Banner | null>(null);
  const { shown, step, readUpTo } = progress;
  const done = shown >= transcript.length;

  // 開いている部屋は、届いた分まで常に見ている
  const seen: SeenFrom = openRoom === null ? seenFrom : { ...seenFrom, [openRoom]: shown };
  const deliverable = canDeliver(story, transcript, shown, openRoom, seen);

  useEffect(() => {
    if (progress.shown >= transcript.length || !deliverable) return;
    if (prefersReducedMotion()) {
      const to = skipTarget(story, transcript, progress.shown, openRoom, seen);
      setProgress({ shown: to, step: 0, readUpTo: to });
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
    // seen は openRoom と seenFrom から決まるので、依存に含めない
  }, [progress, transcript, deliverable, openRoom, story]);

  // 開いていない部屋に発言が届いたら、LINE の通知のように上部に出す
  const lastShown = useRef(shown);
  useEffect(() => {
    const from = lastShown.current;
    lastShown.current = shown;
    if (openRoom === null) return;
    const arrived = transcript.slice(from, shown).filter((e) => e.kind === "line" && roomOf(story, e) !== openRoom);
    const last = arrived[arrived.length - 1];
    if (!last || last.kind !== "line") return;
    const room = roomOf(story, last);
    setBanner({ key: shown, room, name: charaName(story, room), text: last.text });
  }, [shown, openRoom, story, transcript]);

  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [banner]);

  const open = (room: string | null) => {
    setSeenFrom((s) => ({ ...s, ...(openRoom !== null && { [openRoom]: shown }), ...(room !== null && { [room]: shown }) }));
    setOpenRoom(room);
    setAnimateFrom(shown);
    if (room !== null) setBanner((b) => (b?.room === room ? null : b));
  };

  const pending = transcript[shown];
  const typing =
    !done && deliverable && pending !== undefined && roomOf(story, pending) === openRoom && (revealSteps(transcript, shown)[step]?.typing ?? false);
  const visible = transcript.slice(0, shown);
  const rooms = summarizeRooms(story, visible, seen);
  const otherUnread = rooms.filter((r) => r.chara !== openRoom).reduce((n, r) => n + r.unread, 0);
  const bubbles = openRoom === null ? [] : roomBubbles(story, visible, openRoom, animateFrom, readUpTo);
  const choices = currentChoices(story, play.state);
  const canAnswer = done && openRoom === activeRoom;

  // 待ち時間を飛ばしたい読者のために、一覧を押すと届いている分をすぐ表示する
  const skip = () => {
    const to = skipTarget(story, transcript, shown, openRoom, seen);
    if (to > shown) setProgress({ shown: to, step: 0, readUpTo: to });
  };

  return (
    <main className="sc-shell">
      <div className={`sc-chat sc-theme sc-screen-enter ${openRoom === null ? "sc-view-list" : "sc-view-room"}`}>
        {banner && (
          <button
            key={banner.key}
            type="button"
            className="sc-banner"
            onClick={() => open(banner.room)}
            aria-label={`${banner.name}からの新着メッセージを開く`}
          >
            {charaAvatar(story, icons, banner.room)}
            <span className="sc-banner-body">
              <span className="sc-banner-name">{banner.name}</span>
              <span className="sc-banner-text">{banner.text}</span>
            </span>
          </button>
        )}
        <MainContainer>
          <Sidebar position="left" scrollable={false} className="sc-talk-list">
            <div className="sc-talk-list-head">
              <span className="sc-talk-list-title">トーク</span>
              <span className="sc-talk-list-story">{story.index.meta.title}</span>
            </div>
            <ConversationList>
              {rooms.map((r) => (
                <Conversation
                  key={r.chara}
                  name={r.name}
                  info={r.lastText}
                  lastActivityTime={entryTime(story, visible, r.lastIndex) ?? undefined}
                  unreadCnt={r.unread}
                  active={r.chara === openRoom}
                  onClick={() => open(r.chara)}
                  onKeyDown={activateOnKey(() => open(r.chara))}
                  role="button"
                  tabIndex={0}
                  aria-label={r.unread > 0 ? `${r.name}、未読${r.unread}件` : r.name}
                >
                  {charaAvatar(story, icons, r.chara)}
                </Conversation>
              ))}
            </ConversationList>
          </Sidebar>
          {openRoom === null ? (
            <div className="sc-room-empty">トークを選んでください</div>
          ) : (
            <ChatContainer>
              <ConversationHeader>
                <ConversationHeader.Back className="sc-back">
                  <button type="button" className="sc-back-button" onClick={() => open(null)} aria-label="トーク一覧へ戻る">
                    <svg className="sc-back-arrow" viewBox="0 0 12 20" aria-hidden="true">
                      <path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {otherUnread > 0 && <span className="sc-back-count">{otherUnread}</span>}
                  </button>
                </ConversationHeader.Back>
                <ConversationHeader.Content
                  userName={
                    <span key={openRoom} className="sc-fade-in">
                      {charaName(story, openRoom)}
                    </span>
                  }
                  info={
                    typing ? (
                      <span key="typing" className="sc-typing">
                        入力中…
                      </span>
                    ) : undefined
                  }
                />
              </ConversationHeader>
              <MessageList key={openRoom} scrollBehavior="smooth" onClick={skip}>
                {bubbles.map((b, i) => {
                  const pos = position(bubbles, i);
                  // LINE と同じく、相手の発言の塊の先頭にだけアイコンを出す
                  const head = b.direction === "incoming" && (pos === "first" || pos === "single");
                  return (
                  <Message
                    key={b.key}
                    data-time={b.time ?? undefined}
                    avatarPosition={head ? "tl" : undefined}
                    avatarSpacer={b.direction === "incoming" && !head}
                    className={
                      [b.animate && "sc-enter", b.read && "sc-read", b.read && b.animate && "sc-read-enter"].filter(Boolean).join(" ") ||
                      undefined
                    }
                    model={{ direction: b.direction, position: pos }}
                  >
                    {head && charaAvatar(story, icons, openRoom)}
                    {/* 既定の html 表示はプレイヤー名をHTMLとして解釈するため、テキスト表示を使う */}
                    <Message.TextContent text={b.text} />
                  </Message>
                  );
                })}
              </MessageList>
              <ChoiceBar as={MessageInput}>
                {!canAnswer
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
          )}
        </MainContainer>
      </div>
    </main>
  );
}
