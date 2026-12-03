import type { Metadata } from "next";
import "./globals.css";
import { profile } from "@/data/profile";

// Fonts load as a normal browser stylesheet (next/font/google broke Turbopack on this machine).
const FONTS =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Noto+Sans+Khmer:wght@400;600&family=Pixelify+Sans:wght@500;700&display=swap";

// Runs before the page paints, so a visitor who chose dark mode never sees a white flash.
const THEME_SCRIPT = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export const metadata: Metadata = {
  title: `${profile.name} – Portfolio`,
  description: profile.tagline.en,
  alternates: { languages: { en: "/", km: "/km" } },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script may set data-theme before React loads.
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
