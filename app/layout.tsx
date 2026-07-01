import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Work_Sans, IBM_Plex_Mono } from "next/font/google";
import NativeShell from "@/components/NativeShell";
import "./globals.css";

// Google, "Big Shoulders Display" alt ailesini "Big Shoulders" değişken fontuna
// (opsz ekseniyle) birleştirdi — display kesimi almak için opsz'i globals.css'te
// (.font-display) 72'ye sabitliyoruz.
const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["500"],
});

export const metadata: Metadata = {
  title: "Pollenkompass",
  description: "Dein persönlicher Guide für Tage mit Heuschnupfen.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#1B2A33",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="de"
      className={`${bigShoulders.variable} ${workSans.variable} ${plexMono.variable}`}
    >
      <body>
        <NativeShell />
        <div className="app-shell">{children}</div>
      </body>
    </html>
  );
}
