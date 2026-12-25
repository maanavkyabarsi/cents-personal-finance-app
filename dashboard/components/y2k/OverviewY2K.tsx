"use client";

import { useCallback, useState, type ReactNode } from "react";
import {
  currency,
  currencyCents,
  dateStr,
  dayLabel,
  monthLabel,
  monthLabelLong,
  percent,
  prettyCategory,
} from "@/lib/format";
import type { CategorySummary, DashboardOverview, TransactionRow } from "@/lib/types";
import { Skeleton, cx } from "../primitives";
import { SpendingTrends } from "../SpendingTrends";
import { TransactionPanel } from "./TransactionPanel";
import { Amount, isDimmed, txnTitle, type TransactionActions } from "./transactions";
import { Art, ChromeBar } from "./ui";

const RECENT_COUNT = 6;
const CATEGORY_COUNT = 7;

export function OverviewY2K({
  filters,
  month,
  summaries,
  overview,
  recent,
  accountId,
  onOpenCategory,
  onViewCategories,
  onViewTransactions,
  ...actions
}: TransactionActions & {
  filters: ReactNode;
  month: string;
  summaries: CategorySummary[];
  overview: DashboardOverview | null;
  recent: TransactionRow[] | null;
  accountId: string | null;
  onOpenCategory: (category: string) => void;
  onViewCategories: () => void;
  onViewTransactions: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const close = useCallback(() => setSelectedId(null), []);
  const rows = recent?.slice(0, RECENT_COUNT) ?? null;
  // Read from the live list so the panel reflects tags and ignores as they are made.
  const selected = rows?.find((t) => t.transaction_id === selectedId) ?? null;

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.27fr)] lg:items-center">
        <div className="relative z-20 flex items-center gap-5">
          {filters}
          <Art name="squiggle" className="hidden h-auto w-[150px] xl:block" />
        </div>
        <HeroCard month={month} overview={overview} />
      </div>

      <div
        className={cx(
          "mt-12 grid gap-x-14 gap-y-12",
          selected
            ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_320px]"
            : "lg:grid-cols-2"
        )}
      >
        <section>
          <SectionTop title="Where it went" onViewAll={onViewCategories} viewLabel="View all categories" />
          {summaries.length === 0 ? (
            <p className="border-t border-border py-6 text-sm text-muted">
              No spending recorded for {monthLabelLong(month)}.
            </p>
          ) : (
            <CategoryRows
              summaries={summaries}
              total={overview?.totalSpent ?? 0}
              compact={!!selected}
              highlight={selected?.pfc_primary ?? null}
              onOpen={onOpenCategory}
            />
          )}
        </section>

        <section>
          <SectionTop title="Recent transactions" onViewAll={onViewTransactions} viewLabel="View all transactions" />
          {rows === null ? (
            <div className="space-y-5 border-t border-border pt-4">
              {Array.from({ length: RECENT_COUNT }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="border-t border-border py-6 text-sm text-muted">No transactions this month.</p>
          ) : (
            <ul>
              {rows.map((t) => {
                const on = t.transaction_id === selected?.transaction_id;
                return (
                  <li key={t.transaction_id} className="border-t border-border">
                    <button
                      type="button"
                      onClick={() => setSelectedId(on ? null : t.transaction_id)}
                      aria-expanded={on}
                      className={cx(
                        "-mx-3 flex w-[calc(100%+1.5rem)] cursor-pointer items-center justify-between gap-4 rounded-2xl px-3 py-2.5 text-left transition-colors",
                        on ? "bg-surface-2" : "hover:bg-surface-hover"
                      )}
                    >
                      <span className={cx("min-w-0", isDimmed(t) && "opacity-55")}>
                        <span className="block truncate font-serif text-[21px] leading-tight text-text">{txnTitle(t)}</span>
                        <span className="block truncate text-[13px] text-muted">
                          {dayLabel(dateStr(t.transaction_date))} · {prettyCategory(t.pfc_primary ?? null)}
                          {t.is_ignored ? " · ignored" : ""}
                          {t.is_tagged ? " · tagged" : ""}
                          {t.event_name ? ` · ${t.event_name}` : ""}
                        </span>
                      </span>
                      <Amount t={t} className="shrink-0 text-[17px]" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {selected && (
          <TransactionPanel key={selected.transaction_id} t={selected} onClose={close} {...actions} />
        )}
      </div>

      <section className="ui-card mt-12 p-5 shadow-[var(--shadow-sm)] sm:p-7">
        <SpendingTrends accountId={accountId} />
      </section>
    </div>
  );
}

function SectionTop({ title, onViewAll, viewLabel }: { title: string; onViewAll: () => void; viewLabel: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="font-serif text-[34px] leading-tight text-text xl:text-[42px]">{title}</h2>
      <button
        type="button"
        onClick={onViewAll}
        aria-label={viewLabel}
        className="shrink-0 cursor-pointer pb-1.5 text-sm text-muted hover:text-text hover:underline"
      >
        View all
      </button>
    </div>
  );
}

function HeroCard({ month, overview }: { month: string; overview: DashboardOverview | null }) {
  if (!overview) return <Skeleton className="h-[266px] w-full rounded-[26px]" />;

  const { totalSpent, budget, remaining, usedRatio, dailyPace, daysElapsed, daysLeft, inMonth } = overview;
  const hasBudget = budget !== null && budget > 0;
  const over = hasBudget && usedRatio > 1;
  const delta = overview.momDeltaPct;
  const stats = [
    { label: "Budget used", value: hasBudget ? percent(usedRatio) : "—", alert: over },
    { label: "Budgeted", value: hasBudget ? currency(budget) : "Not set" },
    over
      ? { label: "Over by", value: currency(-(remaining ?? 0)), alert: true }
      : { label: "Left", value: hasBudget ? currency(remaining ?? 0) : "—" },
    { label: "Daily pace", value: currency(dailyPace) },
  ];

  return (
    <div className="relative">
      <Art name="orbit" className="absolute -z-10 -right-[138px] -top-20 h-auto w-[230px] max-w-none lg:-right-[270px] lg:-top-12 lg:w-[430px]" />
      <section className="ui-card px-6 py-6 shadow-[var(--shadow-md)] sm:px-9">
        <div className="flex justify-between gap-4 text-sm">
          <h1 className="text-[15px] text-text">Spent this month</h1>
          <span className="text-muted">
            {inMonth ? `Day ${daysElapsed} of ${daysElapsed + daysLeft}` : monthLabel(month)}
          </span>
        </div>
        <p className="font-serif text-[72px] leading-[1.15] text-text lg:text-[96px]">{currency(totalSpent)}</p>
        {hasBudget && (
          <div
            role="progressbar"
            aria-label="Budget used"
            aria-valuenow={Math.round(usedRatio * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <ChromeBar ratio={usedRatio} className="bg-surface-2" />
          </div>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-[13px] text-muted">{s.label}</dt>
              <dd className={cx("tnum text-xl", s.alert ? "text-danger" : "text-text")}>{s.value}</dd>
            </div>
          ))}
        </dl>
        {delta !== null && overview.prevMonthKey && (
          <p className="mt-3 text-[13px] text-muted">
            {Math.abs(delta) < 0.5
              ? "No change"
              : `${delta > 0 ? "↑" : "↓"} ${Math.abs(delta).toFixed(1)}%`}{" "}
            vs {monthLabel(overview.prevMonthKey)}
          </p>
        )}
      </section>
    </div>
  );
}

function CategoryRows({
  summaries,
  total,
  compact,
  highlight,
  onOpen,
}: {
  summaries: CategorySummary[];
  total: number;
  compact: boolean;
  highlight: string | null;
  onOpen: (category: string) => void;
}) {
  const top = summaries.slice(0, CATEGORY_COUNT);
  const max = Math.max(...top.map((s) => s.spent), 1);
  return (
    <ul className="border-b border-border">
      {top.map((s) => (
        <li key={s.category} className="border-t border-border">
          <button
            type="button"
            onClick={() => onOpen(s.category)}
            aria-label={`${prettyCategory(s.category)}, ${currencyCents(s.spent)}. View transactions.`}
            className="flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1.5 py-3 text-left transition-colors hover:bg-surface-hover lg:flex-nowrap"
          >
            <span
              className={cx(
                "min-w-0 flex-1 truncate font-serif text-[20px] leading-tight lg:flex-none",
                compact ? "lg:w-[45%]" : "lg:w-[32%]",
                highlight === s.category ? "text-accent" : "text-text"
              )}
            >
              {prettyCategory(s.category)}
            </span>
            <ChromeBar ratio={s.spent / max} className="order-last w-full lg:order-none lg:w-auto lg:flex-1" />
            <span className="tnum w-24 shrink-0 text-right text-[16px] text-text">{currencyCents(s.spent)}</span>
            {!compact && (
              <span className="tnum hidden w-10 shrink-0 text-right text-[13px] text-muted lg:block">
                {percent(total > 0 ? s.spent / total : 0)}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
