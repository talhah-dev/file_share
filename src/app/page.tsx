import { Suspense } from "react";
import { FilzoApp } from "@/components/filzo/filzo-app";
import { GitHubStars } from "@/components/ui/github-stars";
import { ThemeToggler } from "@/components/ui/theme-toggler";

export default function Home() {
  return (
    <>
      <div className="absolute right-4 top-4 z-30 flex items-center gap-2 sm:fixed sm:right-6 sm:top-5">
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
