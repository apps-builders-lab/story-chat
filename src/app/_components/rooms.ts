import type { TranscriptEntry } from "../../lib/engine/index.ts";
import type { Story } from "../../lib/schema.ts";

// LINE のように、会話相手(キャラ)ごとにトークルームを分ける。発言は章の会話相手の部屋に入る

/** 部屋ごとの既読位置。この位置より前の発言は読者が見たものとして扱う */
export type SeenFrom = Record<string, number>;

export type RoomSummary = {
  chara: string;
  name: string;
  /** 部屋に表示済みの最後の発言の位置(一覧の並び順に使う) */
  lastIndex: number;
  /** 一覧に出す最後の発言 */
  lastText: string;
  unread: number;
};

/** entry が属する部屋(キャラid)。章の会話相手で決まる */
export function roomOf(story: Story, entry: TranscriptEntry): string {
  if (entry.kind === "chapter") return entry.chara;
  return story.chapters[entry.chapterId]?.chara ?? "";
}

function isUnreadLine(story: Story, e: TranscriptEntry, i: number, seenFrom: SeenFrom): boolean {
  return e.kind === "line" && i >= (seenFrom[roomOf(story, e)] ?? 0);
}

/** 表示済みの発言から、部屋の一覧を新しい順に作る。発言がまだ無い部屋は出さない */
export function summarizeRooms(story: Story, visible: readonly TranscriptEntry[], seenFrom: SeenFrom): RoomSummary[] {
  const rooms = new Map<string, RoomSummary>();
  visible.forEach((e, i) => {
    if (e.kind === "chapter") return;
    const chara = roomOf(story, e);
    const name = story.index.characters.find((c) => c.id === chara)?.name ?? chara;
    const room = rooms.get(chara) ?? { chara, name, lastIndex: i, lastText: "", unread: 0 };
    room.lastIndex = i;
    room.lastText = e.kind === "choice" ? `あなた: ${e.text}` : e.text;
    if (isUnreadLine(story, e, i, seenFrom)) room.unread += 1;
    rooms.set(chara, room);
  });
  return [...rooms.values()].sort((a, b) => b.lastIndex - a.lastIndex);
}

/**
 * 次の entry をいま届けてよいか。読者が開いていない部屋への発言は、最初の1件(通知になる)だけ届け、
 * 残りは読者がその部屋を開くまで待たせる
 */
export function canDeliver(
  story: Story,
  transcript: readonly TranscriptEntry[],
  shown: number,
  openRoom: string | null,
  seenFrom: SeenFrom,
): boolean {
  const next = transcript[shown];
  if (!next || next.kind !== "line") return true;
  const room = roomOf(story, next);
  if (room === openRoom) return true;
  return !transcript.slice(0, shown).some((e, i) => roomOf(story, e) === room && isUnreadLine(story, e, i, seenFrom));
}

/** 待ち時間を飛ばしたとき、どこまで一度に表示するか。canDeliver が止める位置で止まる */
export function skipTarget(
  story: Story,
  transcript: readonly TranscriptEntry[],
  shown: number,
  openRoom: string | null,
  seenFrom: SeenFrom,
): number {
  let i = shown;
  while (i < transcript.length && canDeliver(story, transcript, i, openRoom, seenFrom)) i += 1;
  return i;
}

/** 吹き出しに添える送信時刻。行の time、無ければ章の time。読者の返事は章の最後の発言と同じ時刻にする */
export function entryTime(story: Story, transcript: readonly TranscriptEntry[], index: number): string | null {
  const entry = transcript[index];
  if (!entry || entry.kind === "chapter") return null;
  const chapter = story.chapters[entry.chapterId];
  if (!chapter) return null;
  if (entry.kind === "choice") return chapter.lines[chapter.lines.length - 1]?.time ?? chapter.time ?? null;
  // 章は合流しないので、同じ章の入口から数えた順番がそのまま lines の位置になる
  let n = 0;
  for (let i = index - 1; i >= 0; i--) {
    const e = transcript[i]!;
    if (e.kind === "chapter" && e.chapterId === entry.chapterId) break;
    if (e.kind === "line" && e.chapterId === entry.chapterId) n += 1;
  }
  return chapter.lines[n]?.time ?? chapter.time ?? null;
}

// アイコン画像の無いキャラの丸の色。白文字を載せないので、背景から浮く中間の明るさにそろえる
const AVATAR_COLORS = ["#7fb3d5", "#f0a07c", "#9ccc8a", "#c3a6e0", "#f2c46d", "#8fc9c0", "#e89bb0", "#a8b4c4"];

/** キャラid から決まる丸の色。同じ id には常に同じ色を返す */
export function avatarColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length]!;
}
