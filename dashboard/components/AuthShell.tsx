"use client";

import type { ReactNode } from "react";
import { useTheme } from "@/lib/useTheme";
import { useUiStyle } from "@/lib/useUiStyle";
import { TopStrip } from "./Topbar";
import { Card } from "./primitives";
import { Y2KShell } from "./y2k/Shell";

export function AuthShell({ children }: { children: ReactNode }) {
  const [theme, setThemeMode] = useTheme();
  const [ui, setUi] = useUiStyle();

  if (ui === "y2k") {
    return (
      <Y2KShell theme={theme} onSetTheme={setThemeMode} onSwitchUi={() => setUi("classic")}>
        <div className="flex flex-1 items-center justify-center py-8">
          <Card className="animate-fade-up w-full max-w-md p-8 sm:p-10">{children}</Card>
        </div>
      </Y2KShell>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <TopStrip theme={theme} onSetTheme={setThemeMode} onSwitchUi={() => setUi("y2k")} />

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="animate-fade-up w-full max-w-md p-8 sm:p-10">
          {children}
        </Card>
      </main>

      <footer className="px-4 pb-[calc(1.5rem+var(--safe-b))] text-center text-xs text-subtle">
        cents · personal finance dashboard
      </footer>
    </div>
  );
}
