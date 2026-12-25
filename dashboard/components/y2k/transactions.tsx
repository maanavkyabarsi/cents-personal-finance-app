"use client";

import { useState } from "react";
import { currencyCents, num } from "@/lib/format";
import { inSeparateEvent } from "@/lib/optimistic";
import type { EventRecord, TransactionRow } from "@/lib/types";
import { TaggedBadge } from "../CategoryTagMenu";
import { EventBadge } from "../EventControls";
import { cx } from "../primitives";

export interface TransactionActions {
  onToggleIgnore: (t: TransactionRow, ignore: boolean) => Promise<boolean>;
  onTagCategory: (t: TransactionRow, category: string | null) => Promise<boolean>;
  onMoveToEvent: (t: TransactionRow, eventId: string | null) => Promise<boolean>;
  events: EventRecord[];
}

export function txnTitle(t: TransactionRow): string {
  return t.merchant_name || t.transaction_name || "Transaction";
}

// Ignored rows and rows in a separate event don't count toward totals.
export function isDimmed(t: TransactionRow): boolean {
  return t.is_ignored || inSeparateEvent(t);
}

export function signedAmount(t: TransactionRow): string {
  const amt = num(t.amount);
  return `${amt < 0 ? "+" : "−"}${currencyCents(Math.abs(amt))}`;
}

export function Amount({ t, className }: { t: TransactionRow; className?: string }) {
  return (
    <span
      className={cx(
        "tnum whitespace-nowrap",
        num(t.amount) < 0 ? "text-accent" : "text-text",
        t.is_ignored && "line-through",
        className
      )}
    >
      {signedAmount(t)}
    </span>
  );
}

export function Badges({ t }: { t: TransactionRow }) {
  return (
    <>
      {t.is_tagged && <TaggedBadge original={t.original_pfc_primary} />}
      {t.event_id && <EventBadge name={t.event_name} counted={t.event_counted} />}
    </>
  );
}

// Tracks which rows have a write running so their controls can be disabled.
export function useBusyRows() {
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const run = async (id: string, write: () => Promise<boolean>) => {
    setBusy((p) => new Set(p).add(id));
    await write();
    setBusy((p) => {
      const next = new Set(p);
      next.delete(id);
      return next;
    });
  };
  return { busy, run };
}
