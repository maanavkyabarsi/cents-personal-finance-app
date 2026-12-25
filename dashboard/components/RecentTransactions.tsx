"use client";

import { useState } from "react";
import { currencyCents, dateStr, dayLabel, num, prettyCategory } from "@/lib/format";
import type { EventRecord, TransactionRow } from "@/lib/types";
import { inSeparateEvent } from "@/lib/optimistic";
import { Inbox } from "./icons";
import { Skeleton } from "./primitives";
import { CategoryTagMenu, TaggedBadge } from "./CategoryTagMenu";
import { EventBadge, EventMoveMenu } from "./EventControls";

function txnTitle(t: TransactionRow): string {
  return t.merchant_name || t.transaction_name || "Transaction";
}

export function RecentTransactions({
  rows,
  onToggleIgnore,
  onTagCategory,
  events,
  onMoveToEvent,
}: {
  rows: TransactionRow[] | null;
  onToggleIgnore: (t: TransactionRow, ignore: boolean) => Promise<boolean>;
  onTagCategory: (t: TransactionRow, category: string | null) => Promise<boolean>;
  events: EventRecord[];
  onMoveToEvent: (t: TransactionRow, eventId: string | null) => Promise<boolean>;
}) {
  const [pending, setPending] = useState<Set<string>>(new Set());

  const tag = async (t: TransactionRow, category: string | null) => {
    setPending((p) => new Set(p).add(t.transaction_id));
    await onTagCategory(t, category);
    setPending((p) => {
      const next = new Set(p);
      next.delete(t.transaction_id);
      return next;
    });
  };

  const move = async (t: TransactionRow, eventId: string | null) => {
    setPending((p) => new Set(p).add(t.transaction_id));
    await onMoveToEvent(t, eventId);
    setPending((p) => {
      const next = new Set(p);
      next.delete(t.transaction_id);
      return next;
    });
  };

  const toggle = async (t: TransactionRow) => {
    setPending((p) => new Set(p).add(t.transaction_id));
    await onToggleIgnore(t, !t.is_ignored);
    setPending((p) => {
      const next = new Set(p);
      next.delete(t.transaction_id);
      return next;
    });
  };

  if (rows === null) {
    return (
      <div>
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 border-t border-border py-2.5 first:border-t-0"
          >
            <Skeleton className="h-8 w-8 rounded-[9px]" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-2.5 w-16" />
            </div>
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-subtle">
          <Inbox size={18} />
        </span>
        <p className="text-[13px] text-muted">No transactions this month</p>
      </div>
    );
  }

  const sorted = [...rows].sort(
    (a, b) =>
      (dateStr(b.transaction_date) ?? "").localeCompare(
        dateStr(a.transaction_date) ?? ""
      )
  );

  return (
    <div>
      {sorted.map((t) => {
        const title = txnTitle(t);
        const amt = num(t.amount);
        const refund = amt < 0;
        // Ignored rows and rows in a separate event don't count toward totals.
        const dimmed = t.is_ignored || inSeparateEvent(t);
        return (
          <div
            key={t.transaction_id}
            className="group flex items-start gap-3 border-t border-border py-2.5 first:border-t-0"
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-surface-2 text-[13px] font-semibold text-primary ${
                dimmed ? "opacity-50" : ""
              }`}
              aria-hidden
            >
              {title.charAt(0).toUpperCase()}
            </span>
            {/* Name and amount on top, details and actions below, so neither gets squeezed. */}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <p
                  className={`min-w-0 text-[13px] font-medium text-text [overflow-wrap:anywhere] ${
                    dimmed ? "opacity-50" : ""
                  }`}
                >
                  {title}
                </p>
                <span
                  className={`num shrink-0 text-[13px] font-medium ${
                    refund ? "text-accent" : "text-text"
                  } ${t.is_ignored ? "line-through opacity-50" : ""}`}
                >
                  {refund ? "+" : "−"}
                  {currencyCents(Math.abs(amt))}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div
                  className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] text-subtle ${
                    dimmed ? "opacity-50" : ""
                  }`}
                >
                  <span>
                    {dayLabel(dateStr(t.transaction_date))} ·{" "}
                    {prettyCategory(t.pfc_primary ?? null)}
                  </span>
                  {t.is_tagged && <TaggedBadge original={t.original_pfc_primary} />}
                  {t.event_id && <EventBadge name={t.event_name} counted={t.event_counted} />}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <CategoryTagMenu
                    isTagged={!!t.is_tagged}
                    disabled={pending.has(t.transaction_id)}
                    label={`Tag category for ${title}`}
                    onSelect={(c) => tag(t, c)}
                    className="w-[72px] text-[11.5px]"
                  />
                  <EventMoveMenu
                    events={events}
                    currentEventId={t.event_id}
                    disabled={pending.has(t.transaction_id)}
                    label={`Move ${title} to an event`}
                    onSelect={(id) => move(t, id)}
                    className="w-[76px] text-[11.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => toggle(t)}
                    disabled={pending.has(t.transaction_id)}
                    aria-label={`${t.is_ignored ? "Restore" : "Ignore"} ${title}`}
                    className="shrink-0 cursor-pointer rounded-md px-1.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t.is_ignored ? "Restore" : "Ignore"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
