"use client";

import { useState, type ReactNode } from "react";
import { dateStr, dayLabel, num, prettyCategory } from "@/lib/format";
import type { TransactionRow } from "@/lib/types";
import { CategoryTagMenu } from "../CategoryTagMenu";
import { EventMoveMenu } from "../EventControls";
import { ChevronDown } from "../icons";
import { Skeleton, cx } from "../primitives";
import { Amount, Badges, isDimmed, txnTitle, useBusyRows, type TransactionActions } from "./transactions";
import { Pill, Title } from "./ui";

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "out", label: "Money out", test: (t: TransactionRow) => num(t.amount) > 0 },
  { id: "in", label: "Money in", test: (t: TransactionRow) => num(t.amount) < 0 },
  { id: "ignored", label: "Ignored", test: (t: TransactionRow) => t.is_ignored },
];

const COLUMNS =
  "lg:grid lg:grid-cols-[minmax(0,1.9fr)_64px_minmax(0,1.2fr)_110px_300px] lg:items-center lg:gap-x-6";

export function TransactionsY2K({
  filters,
  rows,
  events,
  onToggleIgnore,
  onTagCategory,
  onMoveToEvent,
}: TransactionActions & { filters: ReactNode; rows: TransactionRow[] | null }) {
  const [filterId, setFilterId] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const { busy, run } = useBusyRows();
  const shown = rows?.filter(FILTERS.find((f) => f.id === filterId)!.test) ?? null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <Title className="text-[42px]! lg:text-[72px]!">Recent transactions</Title>
        <div className="flex flex-wrap gap-2 lg:pb-3" role="group" aria-label="Filter transactions">
          {FILTERS.map((f) => (
            <Pill
              key={f.id}
              solid
              selected={filterId === f.id}
              aria-pressed={filterId === f.id}
              onClick={() => setFilterId(f.id)}
              className="px-4!"
            >
              {f.label}
            </Pill>
          ))}
        </div>
      </div>
      <div className="mt-5">{filters}</div>

      <div className={cx("mt-8 hidden pb-3 text-[13px] text-muted", COLUMNS)} aria-hidden>
        <span>Merchant</span>
        <span>Date</span>
        <span>Category</span>
        <span className="text-right">Amount</span>
        <span>Tag and event</span>
      </div>

      {shown === null ? (
        <div className="mt-6 space-y-4 lg:mt-0">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="mt-6 border-t border-border py-10 text-center text-sm text-muted lg:mt-0">
          {filterId === "all" ? "No transactions this month." : "Nothing matches this filter."}
        </p>
      ) : (
        <ul className="mt-6 border-b border-border lg:mt-0">
          {shown.map((t) => {
            const id = t.transaction_id;
            const title = txnTitle(t);
            const open = openId === id;
            const faded = isDimmed(t) && "opacity-55";
            const date = dayLabel(dateStr(t.transaction_date));
            const category = prettyCategory(t.pfc_primary ?? null);
            return (
              <li key={id} className={cx("relative border-t border-border py-3", COLUMNS)}>
                {/* Below lg the row is a header that reveals its actions. */}
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : id)}
                  aria-expanded={open}
                  aria-label={`Actions for ${title}`}
                  className="absolute inset-x-0 top-0 h-[68px] cursor-pointer lg:hidden"
                />
                <div className="flex items-center justify-between gap-3 lg:contents">
                  <div className={cx("min-w-0", faded)}>
                    <p className="truncate font-serif text-[22px] leading-tight text-text">{title}</p>
                    <p className="truncate text-[13px] text-muted lg:hidden">
                      {date} · {category}
                    </p>
                    {(t.is_tagged || t.event_id) && (
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        <Badges t={t} />
                      </p>
                    )}
                  </div>
                  <span className={cx("hidden text-sm text-muted lg:block", faded)}>{date}</span>
                  <span className={cx("hidden truncate text-sm text-muted lg:block", faded)}>{category}</span>
                  <span className="flex shrink-0 items-center gap-2 lg:justify-end">
                    <Amount t={t} className="text-[16px]" />
                    <ChevronDown size={16} className={cx("text-muted transition-transform lg:hidden", open && "rotate-180")} />
                  </span>
                </div>
                <div className={cx("items-center gap-2 max-lg:mt-3 lg:flex", open ? "flex" : "hidden")}>
                  <CategoryTagMenu
                    isTagged={!!t.is_tagged}
                    disabled={busy.has(id)}
                    label={`Tag category for ${title}`}
                    onSelect={(c) => run(id, () => onTagCategory(t, c))}
                    className="h-9 min-w-0 flex-1 text-[13px]"
                  />
                  <EventMoveMenu
                    events={events}
                    currentEventId={t.event_id}
                    disabled={busy.has(id)}
                    label={`Move ${title} to an event`}
                    onSelect={(e) => run(id, () => onMoveToEvent(t, e))}
                    className="h-9 min-w-0 flex-1 text-[13px]"
                  />
                  <button
                    type="button"
                    disabled={busy.has(id)}
                    onClick={() => run(id, () => onToggleIgnore(t, !t.is_ignored))}
                    aria-label={`${t.is_ignored ? "Restore" : "Ignore"} ${title}`}
                    className="w-16 shrink-0 cursor-pointer py-2 text-center text-[13px] text-text underline underline-offset-2 disabled:opacity-50"
                  >
                    {t.is_ignored ? "Restore" : "Ignore"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
