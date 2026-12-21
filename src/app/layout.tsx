import type { Metadata, Viewport } from "next";
import { DM_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { QueryProvider } from "@/components/providers/query-provider";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Filzo — Share text & files",
  description: "Minimal text and file sharing — global or same Wi-Fi.",
  other: {
    "color-scheme": "dark light",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#120F17" },
    { media: "(prefers-color-scheme: light)", color: "#F6F4F9" },
  ],
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("dark h-full antialiased", dmSans.variable, geistMono.variable)}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans overflow-x-clip">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}

