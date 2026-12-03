import { z } from "zod";
import { replay, type PlayState, type Playthrough } from "./engine/index.ts";
import type { Story } from "./schema.ts";

// 簡易セーブ。行動列が正本で、スナップショットは再生結果の照合に使う

export const SAVE_VERSION = 1;

export type SaveStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const SaveSchema = z.strictObject({
  saveVersion: z.literal(SAVE_VERSION),
  storyTitle: z.string(),
  playerName: z.string().min(1),
  actions: z.array(z.strictObject({ chapter: z.string(), choice: z.string() })),
  snapshot: z.strictObject({
    chapterId: z.string(),
    flags: z.array(z.string()),
    ending: z.string().nullable(),
  }),
});

export type SaveData = z.infer<typeof SaveSchema>;

export type LoadResult =
  | { status: "none" }
  | { status: "ok"; play: Playthrough }
  | { status: "invalid"; reason: string };

export function saveKey(story: Story): string {
  return `story-chat:save:${story.index.meta.title}`;
}

export function writeSave(storage: SaveStorage, story: Story, state: PlayState): void {
  const data: SaveData = {
    saveVersion: SAVE_VERSION,
    storyTitle: story.index.meta.title,
    playerName: state.playerName,
    actions: state.actions,
    snapshot: { chapterId: state.chapterId, flags: state.flags, ending: state.ending },
  };
  storage.setItem(saveKey(story), JSON.stringify(data));
}

export function clearSave(storage: SaveStorage, story: Story): void {
  storage.removeItem(saveKey(story));
}

export function readSave(storage: SaveStorage, story: Story): LoadResult {
  const raw = storage.getItem(saveKey(story));
  if (raw === null) return { status: "none" };

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { status: "invalid", reason: "セーブデータが壊れています" };
  }
  const parsed = SaveSchema.safeParse(json);
  if (!parsed.success) return { status: "invalid", reason: "セーブデータの形式が古いか壊れています" };
  const data = parsed.data;
  if (data.storyTitle !== story.index.meta.title) return { status: "invalid", reason: "別の作品のセーブデータです" };

  let play: Playthrough;
  try {
    play = replay(story, data.playerName, data.actions);
  } catch {
    return { status: "invalid", reason: "作品が更新されたため、セーブデータを再生できません" };
  }
  const { state } = play;
  const snap = data.snapshot;
  const matches =
    state.chapterId === snap.chapterId &&
    state.ending === snap.ending &&
    state.flags.length === snap.flags.length &&
    state.flags.every((f, i) => f === snap.flags[i]);
  if (!matches) return { status: "invalid", reason: "セーブデータの内容が再生結果と一致しません" };
  return { status: "ok", play };
}
