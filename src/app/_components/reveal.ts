import type { TranscriptEntry } from "../../lib/engine/index.ts";

// 相手の反応の段取り。読者が送ると、相手が読み(既読)、打ち(入力中)、短い文を分けて送ってくる

const READ_MS = 500;
const TYPE_BASE_MS = 250;
const TYPE_PER_CHAR_MS = 20;
const TYPE_MAX_MS = 1200;
const SEPARATOR_MS = 350;

/** 1つの entry を表示するまでの段取りの1段 */
export type RevealStep = {
  /** この段に入ってから次の段へ進むまでの時間(ミリ秒) */
  delay: number;
  /** "read": 直前の読者の吹き出しに既読を付ける。"show": entry を表示する */
  action: "read" | "show";
  /** この段の間、相手が入力中であることを示すか */
  typing: boolean;
};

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

/** 文字列から決まる 0.85 から 1.15 の係数。乱数を使わず、同じ文には常に同じ揺らぎを与える */
export function jitter(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return 0.85 + ((h >>> 0) % 1000) / 1000 * 0.3;
}

/** 相手がこの文を打つのにかかる時間。短い文は立て続けに、長い文の前は間が空く */
export function typingTime(text: string): number {
  return Math.round(Math.min(TYPE_MAX_MS, TYPE_BASE_MS + text.length * TYPE_PER_CHAR_MS) * jitter(text));
}

/** transcript[index] を表示するまでの段取り。同じ入力には常に同じ値を返す */
export function revealSteps(transcript: readonly TranscriptEntry[], index: number): RevealStep[] {
  const entry = transcript[index];
  if (!entry || entry.kind === "choice") return [{ delay: 0, action: "show", typing: false }];

  if (entry.kind === "chapter") {
    const show: RevealStep = { delay: isCharaSwitch(transcript, index) ? SEPARATOR_MS : 0, action: "show", typing: false };
    // 読者が送った直後は、まず相手が読む(既読が付く)までの間を置く
    const prev = transcript[index - 1];
    if (prev?.kind === "choice") {
      return [{ delay: Math.round(READ_MS * jitter(prev.text)), action: "read", typing: false }, show];
    }
    return [show];
  }

  return [{ delay: typingTime(entry.text), action: "show", typing: true }];
}
