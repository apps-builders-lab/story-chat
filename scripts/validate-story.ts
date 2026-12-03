import path from "node:path";
import { validateStoryDir } from "../src/lib/story-files.ts";

// 使い方: node scripts/validate-story.ts [作品ディレクトリ](省略時はサンプル作品)
const dir = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, "../src/stories/sample"));
const issues = validateStoryDir(dir);
if (issues.length > 0) {
  for (const i of issues) console.error(`NG ${i.file}: ${i.message}`);
  console.error(`スキーマ検証: ${issues.length}件の問題があります`);
  process.exit(1);
}
console.log(`スキーマ検証: OK (${path.relative(process.cwd(), dir) || "."})`);