import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { SkipLink } from "@/components/layout/SkipLink";

const inter = Inter({ subsets: ["latin"], variable: "--nf-inter" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--nf-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--nf-mono" });

const DESCRIPTION =
  "Explore the human body in 3D: anatomy, living physiology, virtual dissection, pathology, an AI tutor grounded in sources, challenges and research, in one learning platform.";

export const metadata: Metadata = {
  title: "HUMANX — Explore the Human Body",
  description: DESCRIPTION,
  applicationName: "HUMANX",
  openGraph: { title: "HUMANX — Explore the Human Body", description: DESCRIPTION, type: "website", siteName: "HUMANX" },
};

export const viewport: Viewport = {
  themeColor: "#080D14",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable} ${mono.variable}`}>
      <body className="font-sans antialiased">
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
