import { z } from "zod";

// シナリオフォーマットの正本。docs/schema.json はここから scripts/gen-schema.ts で生成する。

export const FORMAT_VERSION = 1;

const Id = z
  .string()
  .regex(/^[A-Za-z0-9_-]+$/, "idは半角英数字と _ - だけで書いてください");

export const CharacterSchema = z.strictObject({
  id: Id,
  name: z.string().min(1),
});

export const ChapterRefSchema = z.strictObject({
  id: Id,
  // 索引からの相対パス。章ファイルは chapters/ 配下に置く
  file: z.string().regex(/^chapters\/[A-Za-z0-9_-]+\.json$/, "fileは chapters/<名前>.json の形で書いてください"),
});

export const EndingRefSchema = z.strictObject({
  id: Id,
  chapter: Id,
});

export const StoryIndexSchema = z.strictObject({
  formatVersion: z.literal(FORMAT_VERSION),
  engine: z.literal("scripted"),
  meta: z.strictObject({
    title: z.string().min(1),
  }),
  characters: z.array(CharacterSchema).min(1),
  firstChapter: Id,
  chapters: z.array(ChapterRefSchema).min(1),
  endings: z.array(EndingRefSchema).min(1),
  flags: z.array(Id),
});

export const LineSchema = z.strictObject({
  text: z.string().min(1),
});

export const ChoiceSchema = z.strictObject({
  id: Id,
  label: z.string().min(1),
  to: Id,
  // 省略時はフラグを立てない
  set: z.array(Id).optional(),
});

export const ChapterSchema = z.strictObject({
  id: Id,
  chara: Id,
  lines: z.array(LineSchema).min(1),
  choices: z.array(ChoiceSchema),
  ending: Id.nullable(),
});

export type Character = z.infer<typeof CharacterSchema>;
export type StoryIndex = z.infer<typeof StoryIndexSchema>;
export type Line = z.infer<typeof LineSchema>;
export type Choice = z.infer<typeof ChoiceSchema>;
export type Chapter = z.infer<typeof ChapterSchema>;

/** 索引と、索引の章idをキーにした章データの組。再生器とlintはこの形を受け取る */
export type Story = {
  index: StoryIndex;
  chapters: Record<string, Chapter>;
};