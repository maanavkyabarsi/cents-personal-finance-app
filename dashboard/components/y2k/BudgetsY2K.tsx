"use client";

import { useState, type ReactNode } from "react";
import { budgetStatus, type BudgetStatus } from "@/lib/derive";
import { currency, currencyCents, percent, prettyCategory } from "@/lib/format";
import { cx } from "../primitives";
import { useTheme } from "@/lib/useTheme";
import { artSrc } from "./art";
import { Art, ChromeBar, Pill, Title } from "./ui";

const STATUS: Record<BudgetStatus, { label: string; tone: string }> = {
  under: { label: "On track", tone: "text-accent" },
  warning: { label: "Getting close", tone: "text-warning" },
  high: { label: "Close to limit", tone: "text-warning" },
  over: { label: "Over budget", tone: "text-danger" },
  none: { label: "No budget", tone: "text-muted" },
};

const OVERALL = "__overall__";

export function BudgetsY2K({
  filters,
  categories,
  budgets,
  spentByCategory,
  overallBudget,
  overallSpent,
  onSave,
  onSaveOverall,
}: {
  filters: ReactNode;
  categories: string[];
  budgets: Map<string, number>;
  spentByCategory: Map<string, number>;
  overallBudget: number | null;
  overallSpent: number;
  onSave: (category: string, limit: number, isNew: boolean) => Promise<boolean>;
  onSaveOverall: (limit: number, isNew: boolean) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const stop = () => setEditing(null);
  const spent = (c: string) => spentByCategory.get(c) ?? 0;
  const bySpend = [...categories].sort((a, b) => spent(b) - spent(a));
  const withBudget = bySpend.filter((c) => budgets.has(c));
  const without = bySpend.filter((c) => !budgets.has(c));
  const overallRatio = overallBudget ? overallSpent / overallBudget : 0;
  const overall = STATUS[budgetStatus(overallSpent, overallBudget)];

  return (
    <div>
      <div className="relative flex items-center justify-between lg:justify-center">
        <Title>Budgets</Title>
        <Art name="star" className="-my-6 mr-6 h-auto w-16 lg:absolute lg:-top-6 lg:left-2 lg:my-0 lg:w-[104px]" />
      </div>
      <div className="mt-5 flex lg:justify-center">{filters}</div>

      <section className="ui-card mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 px-6 py-5 shadow-[var(--shadow-sm)]">
        <div className="min-w-0 flex-[1_1_16rem]">
          <h2 className="font-serif text-2xl text-text">Overall monthly budget</h2>
          <p className="tnum mt-0.5 text-[13px] text-muted">
            {overallBudget
              ? `${currency(overallSpent)} of ${currency(overallBudget)} · ${percent(overallRatio)} · `
              : `${currency(overallSpent)} so far · `}
            <span className={overall.tone}>{overall.label}</span>
          </p>
          {overallBudget !== null && <ChromeBar ratio={overallRatio} className="mt-3 bg-surface-2" />}
        </div>
        {editing === OVERALL ? (
          <BudgetEditor
            label="Overall monthly budget"
            current={overallBudget}
            onSave={(v) => onSaveOverall(v, overallBudget === null)}
            onDone={stop}
          />
        ) : (
          <Pill onClick={() => setEditing(OVERALL)}>{overallBudget ? "Edit budget" : "Set budget"}</Pill>
        )}
      </section>

      {withBudget.length > 0 && (
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          {withBudget.map((c) => {
            const limit = budgets.get(c)!;
            const status = STATUS[budgetStatus(spent(c), limit)];
            const name = prettyCategory(c);
            return (
              <li key={c} className="flex min-w-0 flex-col items-center text-center">
                <button
                  type="button"
                  onClick={() => setEditing(editing === c ? null : c)}
                  aria-label={`${name}: ${percent(spent(c) / limit)} used, ${status.label}. Edit budget.`}
                  className="group relative w-full max-w-[230px] cursor-pointer rounded-full!"
                >
                  <Ring ratio={spent(c) / limit} />
                  <span className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-serif text-[36px] leading-tight text-text lg:text-[54px]">
                      {percent(spent(c) / limit)}
                    </span>
                    <span className={cx("text-[13px]", status.tone)}>{status.label}</span>
                  </span>
                </button>
                <h2 className="mt-3 max-w-full truncate text-base text-text lg:text-lg">{name}</h2>
                {editing === c ? (
                  <div className="mt-2">
                    <BudgetEditor
                      label={`${name} monthly budget`}
                      current={limit}
                      onSave={(v) => onSave(c, v, false)}
                      onDone={stop}
                    />
                  </div>
                ) : (
                  <p className="tnum text-[13px] text-muted">
                    {currency(spent(c))} of {currency(limit)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {without.length > 0 && (
        <ul className="mt-14 grid gap-x-10 md:grid-cols-2 lg:grid-cols-3">
          {without.map((c) => {
            const name = prettyCategory(c);
            return (
              <li key={c} className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4">
                <div className="min-w-0">
                  <h2 className="truncate text-base text-text">{name}</h2>
                  <p className="tnum text-[13px] text-muted">{currencyCents(spent(c))} so far</p>
                </div>
                {editing === c ? (
                  <BudgetEditor
                    label={`${name} monthly budget`}
                    current={null}
                    onSave={(v) => onSave(c, v, true)}
                    onDone={stop}
                  />
                ) : (
                  <Pill onClick={() => setEditing(c)} aria-label={`Set budget for ${name}`}>
                    Set budget
                  </Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {categories.length === 0 && (
        <p className="mt-10 text-center text-sm text-muted">
          Your spending categories appear here once transactions sync.
        </p>
      )}
    </div>
  );
}

function BudgetEditor({
  label,
  current,
  onSave,
  onDone,
}: {
  label: string;
  current: number | null;
  onSave: (limit: number) => Promise<boolean>;
  onDone: () => void;
}) {
  const [value, setValue] = useState(current !== null ? String(current) : "");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const parsed = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(parsed) && parsed >= 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    if (parsed === current) return onDone();
    setSaving(true);
    const ok = await onSave(parsed);
    // On success the row may already have moved to the other group and unmounted this.
    setSaving(false);
    if (ok) onDone();
    else setFailed(true);
  };

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onDone()}>
      <div className="flex items-center justify-center gap-1.5">
        <span className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">$</span>
          <input
            autoFocus
            aria-label={label}
            inputMode="decimal"
            value={value}
            placeholder="0"
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ""))}
            className="tnum h-10 w-24 rounded-full border border-border-strong bg-surface pl-6 pr-2 text-base text-text sm:text-sm"
          />
        </span>
        <Pill type="submit" solid selected disabled={!valid || saving} className="h-10! px-3.5!">
          {saving ? "…" : "Save"}
        </Pill>
      </div>
      <p className={cx("mt-1.5 text-xs", failed ? "text-danger" : "text-muted")} role={failed ? "alert" : undefined}>
        {failed ? "Couldn't save. Try again." : current !== null ? "0 removes it · Esc to cancel" : "Esc to cancel"}
      </p>
    </form>
  );
}

function Ring({ ratio }: { ratio: number }) {
  const [theme] = useTheme();
  const r = 104;
  const shown = Math.min(Math.max(ratio, 0), 1);
  const angle = shown * 2 * Math.PI - Math.PI / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 240 240" className="block w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id="y2k-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--ring-a)" />
          <stop offset="35%" stopColor="var(--ring-b)" />
          <stop offset="65%" stopColor="var(--ring-a)" />
          <stop offset="100%" stopColor="var(--ring-b)" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r={r} fill="none" stroke="var(--border)" strokeWidth="1.5" />
      <circle
        cx="120"
        cy="120"
        r={r}
        fill="none"
        stroke="url(#y2k-ring)"
        strokeWidth="6"
        strokeDasharray={`${shown * c} ${c}`}
        transform="rotate(-90 120 120)"
        className="transition-[stroke-dasharray] duration-500"
      />
      <image
        href={artSrc("sparkle", theme)}
        x={120 + r * Math.cos(angle) - 25}
        y={120 + r * Math.sin(angle) - 25}
        width="50"
        height="50"
      />
    </svg>
  );
}
