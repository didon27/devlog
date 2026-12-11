import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevLog",
  description: "Трекер задач для інженерної команди",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
