import path from "node:path";
import { lintStory } from "../lib/lint.ts";
import { loadStoryDir } from "../lib/story-files.ts";
import { StoryApp } from "./_components/StoryApp.tsx";

// 作品はサーバ側で索引から読み込み、スキーマ検証と構造lintを通したものだけをクライアントへ渡す
function loadSample() {
  const story = loadStoryDir(path.join(process.cwd(), "src/stories/sample"));
  const issues = lintStory(story);
  if (issues.length > 0) {
    throw new Error(`サンプル作品に構造の問題があります:\n${issues.map((i) => i.message).join("\n")}`);
  }
  return story;
}

export default function Page() {
  return <StoryApp story={loadSample()} />;
}