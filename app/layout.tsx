import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CelebMe — Your 24/7 Fame Machine",
  description:
    "CelebMe is an autonomous agent that scrapes viral memes, slaps your face on them, and posts to your socials around the clock. Touch grass while you go viral.",
};

export const viewport: Viewport = {
  themeColor: "#FFFC00",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
