import { Suspense } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { FilzoApp } from "@/components/filzo/filzo-app";
import { GitHubStars } from "@/components/ui/github-stars";
import { ThemeToggler } from "@/components/ui/theme-toggler";

export default function Home() {
  return (
    <>
      <div className="absolute right-4 top-4 z-30 flex items-center gap-2 sm:fixed sm:right-6 sm:top-5">
        <Link
          href="/chat"
          aria-label="Open global chat"
          title="Global chat"
          className="filzo-surface-interactive inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-on-surface-variant outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MessageCircle className="size-4 text-primary" />
          <span className="hidden sm:inline">Chat</span>
        </Link>
        <ThemeToggler defaultTheme="dark" />
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="filzo-surface h-9 w-[66px] rounded-full opacity-60"
            />
          }
        >
          <GitHubStars repo="talhah-dev/file_share" />
        </Suspense>
      </div>
      <FilzoApp />
    </>
  );
}
