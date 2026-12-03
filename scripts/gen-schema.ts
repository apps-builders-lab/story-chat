import { writeFileSync } from "node:fs";
import path from "node:path";
import { buildJsonSchema } from "../src/lib/json-schema.ts";

const out = path.resolve(import.meta.dirname, "../docs/schema.json");
writeFileSync(out, JSON.stringify(buildJsonSchema(), null, 2) + "\n");
console.log(`生成しました: ${path.relative(process.cwd(), out)}`);
