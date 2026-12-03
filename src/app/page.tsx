import path from "node:path";
import { lintStory } from "../lib/lint.ts";
import { loadIcons, loadStoryDir } from "../lib/story-files.ts";
import { STORY_CATALOG } from "../stories/catalog.ts";
import { StoryApp, type StoryEntry } from "./_components/StoryApp.tsx";

// 作品はサーバ側で索引から読み込み、スキーマ検証と構造lintを通したものだけをクライアントへ渡す
function loadCatalog(): StoryEntry[] {
  return STORY_CATALOG.map(({ slug }) => {
    // パスを src/stories 配下に固定し、Next.js のファイル追跡がプロジェクト全体に広がるのを防ぐ
    const dir = path.join(process.cwd(), "src", "stories", slug);
    const story = loadStoryDir(dir);
    const issues = lintStory(story);
    if (issues.length > 0) {
      throw new Error(`作品「${slug}」に構造の問題があります:\n${issues.map((i) => i.message).join("\n")}`);
    }
    return { slug, story, icons: loadIcons(dir, story) };
  });
}

export default function Page() {
  return <StoryApp stories={loadCatalog()} />;
}
