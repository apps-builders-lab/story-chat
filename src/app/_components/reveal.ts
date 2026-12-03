import type { TranscriptEntry } from "../../lib/engine/index.ts";

// 相手の発言を1件ずつ届ける間隔。LINE のように入力中表示は出さず、直前の発言を読む間だけを置く

const FIRST_REPLY_MS = 500;
const READ_BASE_MS = 400;
const READ_PER_CHAR_MS = 25;
const READ_MAX_MS = 1400;
const SEPARATOR_MS = 350;

/** 区切り(会話相手の切り替え)を出す章の入口か */
export function isCharaSwitch(transcript: readonly TranscriptEntry[], index: number): boolean {
  const entry = transcript[index];
  if (entry?.kind !== "chapter") return false;
  for (let i = index - 1; i >= 0; i--) {
    const prev = transcript[i];
    if (prev?.kind === "chapter") return prev.chara !== entry.chara;
  }
  return false;
}

/** transcript[index] を表示する直前に置く待ち時間(ミリ秒)。同じ入力には常に同じ値を返す */
export function revealDelay(transcript: readonly TranscriptEntry[], index: number): number {
  const entry = transcript[index];
  if (!entry || entry.kind === "choice") return 0;
  if (entry.kind === "chapter") return isCharaSwitch(transcript, index) ? SEPARATOR_MS : 0;

  // 直前に読む発言があれば、その長さに応じて待つ。無ければ返信が来るまでの短い間だけ
  const prev = transcript[index - 1];
  if (prev?.kind === "line") return Math.min(READ_MAX_MS, READ_BASE_MS + prev.text.length * READ_PER_CHAR_MS);
  return FIRST_REPLY_MS;
}