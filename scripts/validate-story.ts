import path from "node:path";
import { validateStoryDir } from "../src/lib/story-files.ts";
import { STORY_CATALOG } from "../src/stories/catalog.ts";

// 使い方: node scripts/validate-story.ts [作品ディレクトリ](省略時は同梱作品すべて)
const root = path.resolve(import.meta.dirname, "..");
const dirs = process.argv[2] ? [path.resolve(process.argv[2])] : STORY_CATALOG.map((s) => path.join(root, s.dir));

let failed = false;
for (const dir of dirs) {
  const issues = validateStoryDir(dir);
  const label = path.relative(process.cwd(), dir) || ".";
  if (issues.length > 0) {
    failed = true;
    for (const i of issues) console.error(`NG ${label}/${i.file}: ${i.message}`);
    console.error(`スキーマ検証: ${issues.length}件の問題があります (${label})`);
  } else {
    console.log(`スキーマ検証: OK (${label})`);
  }
}
if (failed) process.exit(1);
