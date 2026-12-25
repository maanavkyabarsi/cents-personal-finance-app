"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { cx } from "../primitives";
import { ART } from "./art";

export function Art({ name, className }: { name: keyof typeof ART; className?: string }) {
  return (
    <Image
      {...ART[name]}
      alt=""
      aria-hidden
      unoptimized
      className={cx("pointer-events-none select-none", className)}
    />
  );
}

export function Backdrop() {
  return <div className="fixed inset-0 -z-10 bg-bg bg-[image:var(--silk)]" aria-hidden />;
}

export function Pill({
  children,
  onClick,
  selected,
  solid,
  className,
  ...rest
}: {
  children: ReactNode;
  onClick?: () => void;
  selected?: boolean;
  // Selected state for filters: filled rather than tinted.
  solid?: boolean;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  "aria-label"?: string;
  "aria-current"?: "page";
  "aria-pressed"?: boolean;
  "aria-expanded"?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border px-5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        selected && solid
          ? "border-primary bg-primary text-on-primary"
          : selected
            ? "border-border-strong bg-text/20 text-text"
            : "border-border-strong text-text hover:bg-surface-hover",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ChromeBar({ ratio, className }: { ratio: number; className?: string }) {
  const pct = Math.min(Math.max(ratio, 0), 1) * 100;
  return (
    <span className={cx("block h-[7px] rounded-full", className)} aria-hidden>
      <span
        className="block h-full min-w-1 rounded-full bg-[image:var(--chrome)] transition-[width] duration-500"
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

export function Title({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1 className={cx("font-serif text-[56px] leading-[1.15] text-text lg:text-[88px]", className)}>
      {children}
    </h1>
  );
}
