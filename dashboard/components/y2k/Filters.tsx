"use client";

import { monthLabel } from "@/lib/format";
import type { EventRecord } from "@/lib/types";
import { Refresh } from "../icons";
import { cx } from "../primitives";
import { AccountSelect, type AccountOption } from "../Topbar";
import { Pill } from "./ui";

export interface FilterProps {
  months: string[];
  month: string;
  onMonthChange: (m: string) => void;
  accountOptions: AccountOption[];
  accountId: string | null;
  onAccountChange: (id: string | null) => void;
  onRefresh: () => void;
  refreshing: boolean;
}

export function Filters({
  months,
  month,
  onMonthChange,
  accountOptions,
  accountId,
  onAccountChange,
  onRefresh,
  refreshing,
  event,
  className,
}: FilterProps & {
  // Overview only: start an event, or jump to the one that is live.
  event?: { live: EventRecord | null; onStart: () => void; onOpen: (id: string) => void };
  className?: string;
}) {
  const live = event?.live;
  return (
    <div className={cx("relative z-20 flex flex-wrap items-center gap-2", className)}>
      {months.length > 0 && (
        <select
          aria-label="Select month"
          value={month}
          onChange={(e) => onMonthChange(e.target.value)}
          className="h-[42px] cursor-pointer appearance-none rounded-full border border-border-strong bg-transparent px-4 text-sm text-text transition-colors hover:bg-surface-hover"
        >
          {months.map((m) => (
            <option key={m} value={m} className="bg-surface text-text">
              {monthLabel(m)}
            </option>
          ))}
        </select>
      )}
      {accountOptions.length > 0 && (
        <AccountSelect options={accountOptions} value={accountId} onChange={onAccountChange} />
      )}
      {event &&
        (live ? (
          <Pill onClick={() => event.onOpen(live.event_id)} className="max-w-56 px-4!">
            <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden />
            <span className="truncate">{live.name}</span>
            <span className="text-accent">live</span>
          </Pill>
        ) : (
          <Pill onClick={event.onStart} className="px-4!">Start event</Pill>
        ))}
      <Pill onClick={onRefresh} disabled={refreshing} aria-label="Refresh data" className="w-[42px] px-0!">
        <Refresh size={16} className={cx(refreshing && "animate-spin")} />
      </Pill>
    </div>
  );
}
