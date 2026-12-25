"use client";

import { useEffect, useRef } from "react";
import { dateStr, prettyCategory } from "@/lib/format";
import type { TransactionRow } from "@/lib/types";
import { CategoryTagMenu } from "../CategoryTagMenu";
import { EventMoveMenu } from "../EventControls";
import { Close } from "../icons";
import { Badges, signedAmount, txnTitle, useBusyRows, type TransactionActions } from "./transactions";

function longDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// One transaction with its actions: a glass card beside the list on desktop, a bottom
// sheet on smaller screens.
export function TransactionPanel({
  t,
  onClose,
  events,
  onToggleIgnore,
  onTagCategory,
  onMoveToEvent,
}: TransactionActions & { t: TransactionRow; onClose: () => void }) {
  const { busy, run } = useBusyRows();
  const closeRef = useRef<HTMLButtonElement>(null);
  const id = t.transaction_id;
  const title = txnTitle(t);
  const disabled = busy.has(id);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:flex max-lg:items-end">
      <div className="animate-fade-in absolute inset-0 bg-black/60 lg:hidden" onClick={onClose} aria-hidden />
      <section
        role="dialog"
        aria-label={`Transaction: ${title}`}
        className="ui-card animate-fade-up w-full p-6 shadow-[var(--shadow-md)] max-lg:max-h-[92dvh] max-lg:overflow-y-auto max-lg:rounded-b-none! max-lg:bg-surface! max-lg:pb-[calc(2rem+var(--safe-b))]"
      >
        <div className="flex items-center justify-between text-sm text-muted">
          Transaction
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close transaction"
            className="-m-2 cursor-pointer rounded-full p-2 text-text hover:bg-surface-hover"
          >
            <Close size={18} />
          </button>
        </div>
        <h3 className="mt-2 font-serif text-[32px] leading-tight text-text [overflow-wrap:anywhere]">{title}</h3>
        <p className="font-serif text-[56px] leading-tight text-text">{signedAmount(t)}</p>

        <dl className="mt-4 space-y-3 border-y border-border py-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Date</dt>
            <dd className="text-text">{longDate(dateStr(t.transaction_date))}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Category</dt>
            <dd className="text-right text-text">{prettyCategory(t.pfc_primary ?? null)}</dd>
          </div>
          {(t.is_tagged || t.event_id) && (
            <div className="flex flex-wrap gap-1.5">
              <Badges t={t} />
            </div>
          )}
        </dl>

        <div className="mt-4 flex gap-3">
          <CategoryTagMenu
            isTagged={!!t.is_tagged}
            disabled={disabled}
            label={`Tag category for ${title}`}
            placeholder="Add tag"
            onSelect={(c) => run(id, () => onTagCategory(t, c))}
            className="h-[42px] min-w-0 flex-1 text-center text-sm"
          />
          <EventMoveMenu
            events={events}
            currentEventId={t.event_id}
            disabled={disabled}
            label={`Move ${title} to an event`}
            placeholder={t.event_id ? "Change event" : "Add to event"}
            onSelect={(e) => run(id, () => onMoveToEvent(t, e))}
            className="h-[42px] min-w-0 flex-1 text-center text-sm"
          />
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => run(id, () => onToggleIgnore(t, !t.is_ignored))}
          className="mt-3 w-full cursor-pointer py-2 text-sm text-muted hover:text-text disabled:opacity-50"
        >
          {t.is_ignored ? "Restore transaction" : "Ignore transaction"}
        </button>
      </section>
    </div>
  );
}
