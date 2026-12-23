import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import {
  GAME_NAME,
  GAME_DESCRIPTION
} from "@/lib/config";

export const metadata: Metadata = {
  title: GAME_NAME,
  description: GAME_DESCRIPTION,
  applicationName: GAME_NAME,
  icons: {
    icon: "/favicon.svg"
  },
  keywords: [
    "Life Simulator",
    "MMO",
    "Life Simulation",
    "Online Game"
  ],
  robots: {
    index: true,
    follow: true
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
