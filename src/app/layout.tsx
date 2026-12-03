import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@chatscope/chat-ui-kit-styles/dist/default/styles.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "story-chat",
  description: "チャット形式で読み進める物語",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
