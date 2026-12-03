import path from "node:path";
import { lintStory } from "../src/lib/lint.ts";
import { loadStoryDir, validateStoryDir } from "../src/lib/story-files.ts";
import { STORY_CATALOG } from "../src/stories/catalog.ts";

// 使い方: node scripts/lint-story.ts [作品ディレクトリ](省略時は同梱作品すべて)
const root = path.resolve(import.meta.dirname, "..");
const dirs = process.argv[2] ? [path.resolve(process.argv[2])] : STORY_CATALOG.map((s) => path.join(root, s.dir));

let failed = false;
for (const dir of dirs) {
  const label = path.relative(process.cwd(), dir) || ".";
  const schemaIssues = validateStoryDir(dir);
  if (schemaIssues.length > 0) {
    failed = true;
    for (const i of schemaIssues) console.error(`NG ${label}/${i.file}: ${i.message}`);
    console.error(`構造lint: スキーマ検証を通らないため中止しました (${label})`);
    continue;
  }
  const issues = lintStory(loadStoryDir(dir));
  if (issues.length > 0) {
    failed = true;
    for (const i of issues) console.error(`NG [${i.code}] ${i.message}`);
    console.error(`構造lint: ${issues.length}件の問題があります (${label})`);
  } else {
    console.log(`構造lint: OK (${label})`);
  }
}
if (failed) process.exit(1);
