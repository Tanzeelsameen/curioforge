"use client";

import { Compass, FolderGit2, Home, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { levelInfo } from "@/engine/progress";
import { useProgress } from "./ProgressProvider";
import { Logo } from "./ui";

const NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/projects", label: "Projects", icon: FolderGit2 },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function AppShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const pathname = usePathname();
  const { progress, ready } = useProgress();
  const level = levelInfo(progress.xp);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-ink-950/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" aria-label="CurioForge start page">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-1.5 text-sm transition-colors ${active ? "bg-white/[0.06] text-fg" : "text-fg-muted hover:text-fg"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <Link href="/profile" className="ml-auto flex items-center gap-3 rounded-full border border-line py-1 pl-1 pr-3 text-xs transition-colors hover:border-line-strong" aria-label={`Level ${level.level}, ${progress.xp} XP`}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--color-cyan)_18%,transparent)] font-mono text-[11px] font-semibold text-cyan">{ready ? level.level : ""}</span>
            <span className="font-mono text-fg-muted">{ready ? `${progress.xp} XP` : "..."}</span>
          </Link>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-4 pb-28 pt-8 sm:px-6 md:pb-16 ${wide ? "max-w-[1500px]" : "max-w-7xl"}`}>{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-ink-950/95 backdrop-blur-md md:hidden">
        {NAV.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${active ? "text-cyan" : "text-fg-dim"}`}>
              <Icon className="h-5 w-5" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
