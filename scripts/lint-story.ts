import path from "node:path";
import { lintStory } from "../src/lib/lint.ts";
import { loadStoryDir, validateStoryDir } from "../src/lib/story-files.ts";

// 使い方: node scripts/lint-story.ts [作品ディレクトリ](省略時はサンプル作品)
const dir = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, "../src/stories/sample"));

const schemaIssues = validateStoryDir(dir);
if (schemaIssues.length > 0) {
  for (const i of schemaIssues) console.error(`NG ${i.file}: ${i.message}`);
  console.error("構造lint: スキーマ検証を通らないため中止しました");
  process.exit(1);
}

const issues = lintStory(loadStoryDir(dir));
if (issues.length > 0) {
  for (const i of issues) console.error(`NG [${i.code}] ${i.message}`);
  console.error(`構造lint: ${issues.length}件の問題があります`);
  process.exit(1);
}
console.log(`構造lint: OK (${path.relative(process.cwd(), dir) || "."})`);