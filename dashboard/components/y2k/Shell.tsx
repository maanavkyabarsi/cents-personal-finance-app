"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ViewId } from "@/lib/types";
import type { Theme } from "@/lib/useTheme";
import { Close, Moon, Sun } from "../icons";
import { cx } from "../primitives";
import { Art, Backdrop, Pill, type Silk } from "./ui";

const NAV: { id: ViewId; label: string }[] = [
  { id: "categories", label: "Categories" },
  { id: "budgets", label: "Budgets" },
  { id: "transactions", label: "Transactions" },
  { id: "events", label: "Events" },
];

// The Figma file has three silk backgrounds; pages without their own reuse one.
const SILK: Record<ViewId, Silk> = {
  overview: "overview",
  transactions: "overview",
  categories: "budgets",
  budgets: "budgets",
  events: "events",
};

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <Art name="mark" className="h-9 w-9" />
      <Art name="wordmark" className="h-[26px] w-auto" />
      <span className="sr-only">cents</span>
    </span>
  );
}

export function Y2KShell({
  theme,
  onSetTheme,
  onSwitchUi,
  nav,
  children,
}: {
  theme: Theme;
  onSetTheme: (t: Theme) => void;
  onSwitchUi: () => void;
  // Omitted on the signed-out pages.
  nav?: { active: ViewId; onSelect: (v: ViewId) => void; onSignOut: () => void };
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const silk = SILK[nav?.active ?? "overview"];

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const go = (v: ViewId) => {
    setMenuOpen(false);
    nav?.onSelect(v);
    window.scrollTo(0, 0);
  };

  const themeButton = (
    <button
      type="button"
      onClick={() => onSetTheme(theme === "dark" ? "light" : "dark")}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full text-text transition-colors hover:bg-surface-hover lg:border lg:border-border-strong"
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );

  const classicButton = (className?: string) => (
    <Pill onClick={onSwitchUi} aria-label="Switch to the classic look" className={className}>
      Classic View
    </Pill>
  );

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <Backdrop silk={silk} />
      <header
        className={cx(
          "z-40 mx-auto flex w-full max-w-[1440px] items-center justify-between pt-[calc(1.25rem+var(--safe-t))] pl-[max(1.25rem,var(--safe-l))] pr-[max(1.25rem,var(--safe-r))] lg:px-12",
          menuOpen ? "fixed inset-x-0 top-0" : "relative"
        )}
      >
        <div className="flex items-center gap-5">
          {nav ? (
            <button type="button" onClick={() => go("overview")} aria-label="cents, go to overview" className="cursor-pointer">
              <Logo />
            </button>
          ) : (
            <Logo />
          )}
          {/* A change of look, not a page, so it sits apart from the nav. */}
          {classicButton(cx("h-8! border-transparent! bg-surface-2 px-3.5! text-[13px]! text-muted!", nav && "max-lg:hidden"))}
        </div>

        <div className="flex items-center gap-2">
          {themeButton}
          {nav ? (
            <>
              <nav aria-label="Primary" className="hidden gap-2 lg:flex">
                {NAV.map(({ id, label }) => (
                  <Pill
                    key={id}
                    onClick={() => go(id)}
                    selected={nav.active === id}
                    aria-current={nav.active === id ? "page" : undefined}
                  >
                    {label}
                  </Pill>
                ))}
              </nav>
              <Pill onClick={nav.onSignOut} className="max-lg:hidden">
                Log Out
              </Pill>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                className="flex h-[44px] w-[44px] cursor-pointer flex-col items-center justify-center gap-[5px] rounded-full border border-border-strong text-text lg:hidden"
              >
                {menuOpen ? (
                  <Close size={18} />
                ) : (
                  <>
                    <span className="h-px w-[18px] bg-current" />
                    <span className="h-px w-[18px] bg-current" />
                  </>
                )}
              </button>
            </>
          ) : null}
        </div>
      </header>

      {nav && menuOpen && (
        <div data-silk={silk} className="y2k-silk fixed inset-0 z-30 flex flex-col overflow-y-auto px-5 pt-[calc(6.5rem+var(--safe-t))] pb-[calc(2rem+var(--safe-b))] lg:hidden">
          <nav aria-label="Primary" className="mb-8">
            {[{ id: "overview" as ViewId, label: "Overview" }, ...NAV].map(({ id, label }) => {
              const on = nav.active === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => go(id)}
                  aria-current={on ? "page" : undefined}
                  className={cx(
                    "flex w-full cursor-pointer items-center justify-between border-b border-border py-4 text-left font-serif text-[36px] leading-tight",
                    on ? "text-text" : "text-muted"
                  )}
                >
                  {label}
                  {on && <Art name="sparkle" className="h-8 w-8" />}
                </button>
              );
            })}
          </nav>
          <div className="mt-auto flex gap-3">
            {classicButton("flex-1")}
            <Pill onClick={nav.onSignOut} className="flex-1">
              Log Out
            </Pill>
          </div>
        </div>
      )}

      {/* Keeps the page from jumping while the header is fixed over the open menu. */}
      {menuOpen && <div className="h-[calc(64px+var(--safe-t))]" aria-hidden />}

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col pt-7 pl-[max(1.25rem,var(--safe-l))] pr-[max(1.25rem,var(--safe-r))] pb-[calc(3rem+var(--safe-b))] lg:px-12 lg:pt-10">
        {children}
      </main>
    </div>
  );
}
