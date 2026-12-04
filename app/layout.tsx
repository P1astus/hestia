import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { DocumentLanguage } from "@/components/document-language";
import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
};

export const viewport: Viewport = {
  themeColor: "#141415",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${geist.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Panes inside the /demo stage add ?embed=1: hide the app chrome before first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if(/[?&]embed=1(&|$)/.test(location.search))document.documentElement.dataset.embed="1"`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <DocumentLanguage />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
