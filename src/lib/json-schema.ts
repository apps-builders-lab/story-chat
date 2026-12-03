import { z } from "zod";
import { ChapterSchema, FORMAT_VERSION, StoryIndexSchema } from "./schema.ts";

// docs/schema.json の中身。索引と章ファイルの2種を $defs に持つ1文書にまとめる
export function buildJsonSchema(): Record<string, unknown> {
  const index = z.toJSONSchema(StoryIndexSchema);
  const chapter = z.toJSONSchema(ChapterSchema);
  const strip = ({ $schema: _ignored, ...rest }: Record<string, unknown>) => rest;
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `story-chat/format-v${FORMAT_VERSION}`,
    title: "story-chat シナリオフォーマット",
    description: "このファイルは src/lib/schema.ts から npm run gen:schema で生成する。手で編集しない。",
    $defs: {
      StoryIndex: { description: "索引(作品ルートの index.json)", ...strip(index) },
      Chapter: { description: "章ファイル(chapters/*.json)", ...strip(chapter) },
    },
    anyOf: [{ $ref: "#/$defs/StoryIndex" }, { $ref: "#/$defs/Chapter" }],
  };
}
