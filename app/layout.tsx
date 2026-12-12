import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "TaskChain — access-controlled Kanban on Cardano",
  description: "Part-based access tokens and a verifiable task history on Cardano.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
