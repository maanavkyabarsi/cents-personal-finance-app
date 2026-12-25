"use client";

import { useEffect, useState } from "react";
import { categoryMeta } from "@/lib/categories";
import {
  currencyCents,
  dateStr,
  dayLabel,
  monthLabelLong,
  num,
  prettyCategory,
} from "@/lib/format";
import type { EventRecord, TransactionRow } from "@/lib/types";
import { inSeparateEvent } from "@/lib/optimistic";
import { CategoryIcon, Close, Inbox, Alert } from "./icons";
import { Button, EmptyState, Skeleton } from "./primitives";
import { authFetch } from "@/lib/authFetch";
import { CategoryTagMenu, TaggedBadge } from "./CategoryTagMenu";
import { EventBadge, EventMoveMenu } from "./EventControls";
import type { PendingWrites } from "@/lib/optimistic";

export interface DrawerTarget {
  category: string;
  month: string;
  accountId: string | null;
}

export function TransactionsDrawer({
  target,
  onClose,
  version,
  pending: pendingWrites,
  onToggleIgnore,
  onTagCategory,
  events,
  onMoveToEvent,
}: {
  target: DrawerTarget | null;
  onClose: () => void;
  version: number;
  pending: PendingWrites;
  onToggleIgnore: (t: TransactionRow, ignore: boolean) => Promise<boolean>;
  onTagCategory: (t: TransactionRow, category: string | null) => Promise<boolean>;
  events: EventRecord[];
  onMoveToEvent: (t: TransactionRow, eventId: string | null) => Promise<boolean>;
}) {
  const [result, setResult] = useState<{ key: string; rows: TransactionRow[] } | null>(
    null
  );
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const open = target !== null;
  const key = target
    ? `${target.category}__${target.month}__${target.accountId ?? ""}`
    : null;

  useEffect(() => {
    if (!target || !key) return;
    let cancelled = false;
    const startedAt = Date.now();
    const url = `/api/transactions?primary_category=${encodeURIComponent(
      target.category
    )}&month_year=${target.month}${
      target.accountId
        ? `&account_id=${encodeURIComponent(target.accountId)}`
        : ""
    }`;
    authFetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: TransactionRow[]) => {
        if (cancelled) return;
        const fetched = Array.isArray(data) ? data : [];
        // Writes still settling in BigQuery are layered over the fetched list.
        setResult({ key, rows: pendingWrites.overlayCategoryRows(fetched, target, startedAt) });
      })
      .catch(() => !cancelled && setErrorKey(key));
    return () => {
      cancelled = true;
    };
  }, [key, target, version, pendingWrites]);

  const toggle = async (t: TransactionRow) => {
    const ignore = !t.is_ignored;
    const setIgnored = (value: boolean) =>
      setResult((r) =>
        r && {
          ...r,
          rows: r.rows.map((row) =>
            row.transaction_id === t.transaction_id ? { ...row, is_ignored: value } : row
          ),
        }
      );
    setPending((p) => new Set(p).add(t.transaction_id));
    setIgnored(ignore); // optimistic
    const ok = await onToggleIgnore(t, ignore);
    setPending((p) => {
      const next = new Set(p);
      next.delete(t.transaction_id);
      return next;
    });
    if (!ok) setIgnored(!ignore); // roll back
  };

  // Optimistically drop the row (a tag change moves it out of this category's list);
  // restore it if the request fails. The version-bump refetch reconciles on success.
  const tag = async (t: TransactionRow, category: string | null) => {
    setPending((p) => new Set(p).add(t.transaction_id));
    const snapshot = result;
    setResult((r) =>
      r && { ...r, rows: r.rows.filter((row) => row.transaction_id !== t.transaction_id) }
    );
    const ok = await onTagCategory(t, category);
    setPending((p) => {
      const next = new Set(p);
      next.delete(t.transaction_id);
      return next;
    });
    if (!ok && snapshot) setResult(snapshot);
  };

  // Event moves change totals server-side, so the version bump refetches the list.
  const move = async (t: TransactionRow, eventId: string | null) => {
    setPending((p) => new Set(p).add(t.transaction_id));
    await onMoveToEvent(t, eventId);
    setPending((p) => {
      const next = new Set(p);
      next.delete(t.transaction_id);
      return next;
    });
  };

  const rows = result && result.key === key ? result.rows : null;
  const error = errorKey === key;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !target) return null;

  const meta = categoryMeta(target.category);
  const sorted = rows
    ? [...rows].sort(
        (a, b) =>
          (dateStr(b.transaction_date) ?? "").localeCompare(
            dateStr(a.transaction_date) ?? ""
          )
      )
    : null;
  const counted = rows ? rows.filter((r) => !r.is_ignored && !inSeparateEvent(r)) : [];
  const total = counted.reduce((s, r) => s + num(r.amount), 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 animate-fade-in bg-black/45"
        onClick={onClose}
        aria-hidden
      />
      <aside className="animate-slide-in relative flex h-full w-full max-w-md flex-col pt-[var(--safe-t)] pr-[var(--safe-r)] pb-[var(--safe-b)] border-l border-border bg-surface shadow-[var(--shadow-lg)]">
        <header className="flex items-start gap-3 border-b border-border px-5 py-4">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl y2k:text-text!"
            style={{ background: `${meta.color}1f`, color: meta.color }}
          >
            <CategoryIcon iconKey={meta.iconKey} size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-text">
              {prettyCategory(target.category)}
            </h2>
            <p className="text-sm text-muted">{monthLabelLong(target.month)}</p>
          </div>
          <Button variant="ghost" aria-label="Close panel" onClick={onClose}>
            <Close size={20} />
          </Button>
        </header>

        {rows && rows.length > 0 && (
          <div className="flex items-baseline justify-between border-b border-border bg-surface-2 px-5 py-3">
            <span className="text-sm text-muted">
              {counted.length} transaction{counted.length === 1 ? "" : "s"}
              {counted.length !== rows.length && ` · ${rows.length - counted.length} not counted`}
            </span>
            <span className="tnum text-sm font-semibold text-text">
              {currencyCents(total)}
            </span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {error && (
            <EmptyState
              icon={<Alert size={22} />}
              title="Couldn't load transactions"
              message="Something went wrong fetching this category. Close and try again."
            />
          )}

          {!error && !sorted && (
            <ul className="space-y-1 p-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="flex items-center justify-between px-2 py-2.5">
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-3.5 w-16" />
                </li>
              ))}
            </ul>
          )}

          {!error && sorted && sorted.length === 0 && (
            <EmptyState
              icon={<Inbox size={22} />}
              title="No transactions"
              message="There are no transactions recorded for this category in this month."
            />
          )}

          {!error && sorted && sorted.length > 0 && (
            <ul className="divide-y divide-border">
              {sorted.map((t) => {
                const amt = num(t.amount);
                const refund = amt < 0;
                return (
                  <li
                    key={t.transaction_id}
                    className="group rounded-lg px-3 py-3 transition-colors hover:bg-surface-hover"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p
                        className={`min-w-0 text-sm font-medium text-text [overflow-wrap:anywhere] ${
                          t.is_ignored || inSeparateEvent(t) ? "opacity-50" : ""
                        }`}
                      >
                        {t.transaction_name || "Unnamed transaction"}
                      </p>
                      <span
                        className={`tnum shrink-0 text-sm font-semibold ${
                          refund ? "text-accent" : "text-text"
                        } ${t.is_ignored ? "line-through opacity-50" : ""}`}
                      >
                        {refund ? "+" : ""}
                        {currencyCents(Math.abs(amt))}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div
                        className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-subtle ${
                          t.is_ignored || inSeparateEvent(t) ? "opacity-50" : ""
                        }`}
                      >
                        <span>{dayLabel(dateStr(t.transaction_date))}</span>
                        {t.is_tagged && <TaggedBadge original={t.original_pfc_primary} />}
                        {t.event_id && <EventBadge name={t.event_name} counted={t.event_counted} />}
                      </div>
                      <div className="ml-auto flex shrink-0 items-center gap-1">
                        <CategoryTagMenu
                          isTagged={!!t.is_tagged}
                          disabled={pending.has(t.transaction_id)}
                          label={`Tag category for ${t.transaction_name || "transaction"}`}
                          onSelect={(c) => tag(t, c)}
                          className="w-[76px] text-xs"
                        />
                        <EventMoveMenu
                          events={events}
                          currentEventId={t.event_id}
                          disabled={pending.has(t.transaction_id)}
                          label={`Move ${t.transaction_name || "transaction"} to an event`}
                          onSelect={(id) => move(t, id)}
                          className="w-[80px] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => toggle(t)}
                          disabled={pending.has(t.transaction_id)}
                          aria-label={`${t.is_ignored ? "Restore" : "Ignore"} ${
                            t.transaction_name || "transaction"
                          }`}
                          className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {t.is_ignored ? "Restore" : "Ignore"}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
