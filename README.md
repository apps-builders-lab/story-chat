# story-chat

チャット形式で物語が進むアプリ(製品v0.1)。実装の正本は CLAUDE.md、仕様は docs/spec.md。

## 動かし方

```bash
npm install
npm run dev
```

ブラウザで http://localhost:3000 を開く。

## 検査

```bash
npm run check
```

型検査(tsc)、スキーマ検証、構造lint、テスト(vitest)を順に実行する。個別には `npm run typecheck`、`npm run validate:story`、`npm run lint:story`、`npm test`。

スキーマ(src/lib/schema.ts)を変えたら `npm run gen:schema` で docs/schema.json を更新する。
