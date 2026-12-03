// 同梱作品の一覧。slug は src/stories 配下のフォルダ名と一致させる。開始画面にはこの順に並ぶ
export const STORY_CATALOG = [
  { slug: "tutorial", dir: "src/stories/tutorial" },
  { slug: "sample", dir: "src/stories/sample" },
] as const;
