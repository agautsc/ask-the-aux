import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ask The Aux",
  description: "Build a shared Spotify playlist by passing one question around the room.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
