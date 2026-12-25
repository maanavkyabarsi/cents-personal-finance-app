"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { localToday, num, prettyCategory } from "@/lib/format";
import type {
  Account,
  CategorySummary,
  DashboardOverview,
  EventInput,
  EventRecord,
  SpendingRow,
  TransactionRow,
  ViewId,
} from "@/lib/types";
import { BottomNav, Sidebar } from "./Sidebar";
import { PageHeader, TopStrip, type AccountOption } from "./Topbar";
import { EventBar } from "./EventBar";
import { StartEventSheet } from "./StartEventSheet";
import { EventsView, type EventPatch } from "./views/EventsView";
import { Toast, type ToastState } from "./Toast";
import { TransactionsDrawer, type DrawerTarget } from "./TransactionsDrawer";
import { Alert } from "./icons";
import { Button, Card, EmptyState, Skeleton } from "./primitives";
import { OverviewView } from "./views/OverviewView";
import { CategoriesView } from "./views/CategoriesView";
import { BudgetsView } from "./views/BudgetsView";
import { BudgetsY2K } from "./y2k/BudgetsY2K";
import { EventsIntro } from "./y2k/EventsIntro";
import { Filters } from "./y2k/Filters";
import { OverviewY2K } from "./y2k/OverviewY2K";
import { Y2KShell } from "./y2k/Shell";
import { TransactionsY2K } from "./y2k/TransactionsY2K";
import { Title } from "./y2k/ui";
import { authFetch } from "@/lib/authFetch";
import {
  applySpendDeltas,
  currentState,
  inSeparateEvent,
  overviewFromSummaries,
  PendingWrites,
  spendDeltas,
  taggedState,
  transactionMonth,
  type SpendState,
} from "@/lib/optimistic";
import { useTheme } from "@/lib/useTheme";
import { useUiStyle } from "@/lib/useUiStyle";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";

const VIEW_META: Record<ViewId, { title: string }> = {
  overview: { title: "Overview" },
  categories: { title: "Categories" },
  budgets: { title: "Budgets" },
  events: { title: "Events" },
  transactions: { title: "Transactions" },
};

export function Dashboard() {
  const [rows, setRows] = useState<SpendingRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [ui, setUi] = useUiStyle();
  const [selectedView, setView] = useState<ViewId>("overview");
  // Only the Y2K look has a Transactions page; Classic lists them on Overview.
  const view = ui === "classic" && selectedView === "transactions" ? "overview" : selectedView;
  const [month, setMonth] = useState<string>("");
  const [theme, setThemeMode] = useTheme();
  const [drawer, setDrawer] = useState<DrawerTarget | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [recent, setRecent] = useState<{
    key: string;
    rows: TransactionRow[];
  } | null>(null);
  const [overallBudget, setOverallBudget] = useState<number | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [budgets, setBudgets] = useState<Map<string, number>>(new Map());
  const [months, setMonths] = useState<string[]>([]);
  const [summaries, setSummaries] = useState<CategorySummary[]>([]);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [events, setEvents] = useState<EventRecord[] | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [startSheetOpen, setStartSheetOpen] = useState(false);
  const [startName, setStartName] = useState("");
  // Bumped after an ignore/unignore so totals and transaction lists refetch.
  const [dataVersion, setDataVersion] = useState(0);
  // Mirror of `summaries` so optimistic updates can compute from the latest value
  // without depending on a stale closure.
  const summariesRef = useRef<CategorySummary[]>([]);
  // Writes that may not be visible to fetches yet; layered over fetched data.
  const [pending] = useState(() => new PendingWrites());

  const load = useCallback(async (showSpinner: boolean) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await authFetch("/api/spending");
      if (!res.ok) throw new Error();
      const data: SpendingRow[] = await res.json();
      setRows(Array.isArray(data) ? data : []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      setRows((r) => r ?? []);
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  const loadOverall = useCallback(async () => {
    try {
      const res = await authFetch("/api/budget/overall");
      if (!res.ok) throw new Error();
      const data: { budget_limit: unknown } = await res.json();
      const limit = num(data.budget_limit as never);
      setOverallBudget(limit > 0 ? limit : null);
    } catch {}
  }, []);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await authFetch("/api/accounts");
      if (!res.ok) throw new Error();
      const data: Account[] = await res.json();
      setAccounts(Array.isArray(data) ? data : []);
    } catch {}
  }, []);

  const loadCategoryBudgets = useCallback(async () => {
    try {
      const res = await authFetch("/api/budget/primary_categories");
      if (!res.ok) throw new Error();
      const data: { category: string | null; limit: unknown }[] = await res.json();
      const categories = new Set<string>();
      const budgetMap = new Map<string, number>();
      for (const row of Array.isArray(data) ? data : []) {
        if (!row.category) continue;
        categories.add(row.category);
        const limit = num(row.limit as never);
        if (row.limit !== null && limit > 0) budgetMap.set(row.category, limit);
      }
      setAllCategories([...categories].sort());
      setBudgets(budgetMap);
    } catch {}
  }, []);

  const loadMonths = useCallback(async () => {
    try {
      const res = await authFetch("/api/months");
      if (!res.ok) throw new Error();
      const data: string[] = await res.json();
      setMonths(Array.isArray(data) ? data : []);
    } catch {}
  }, []);

  const loadEvents = useCallback(async () => {
    try {
      const res = await authFetch("/api/events");
      if (!res.ok) throw new Error();
      const data: EventRecord[] = await res.json();
      setEvents(Array.isArray(data) ? data : []);
    } catch {
      setEvents((e) => e ?? []);
    }
  }, []);

  useEffect(() => {
    // Fetch-on-mount: every setState in these loaders runs after an await, but
    // the lint rule doesn't track await boundaries and flags the first call.
    /* eslint-disable react-hooks/set-state-in-effect */
    load(false);
    loadOverall();
    loadAccounts();
    loadCategoryBudgets();
    loadMonths();
    loadEvents();
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [load, loadOverall, loadAccounts, loadCategoryBudgets, loadMonths, loadEvents]);

  const effectiveMonth = useMemo(() => {
    if (month && months.includes(month)) return month;
    return months.length ? months[months.length - 1] : "";
  }, [month, months]);

  const accountMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of accounts) if (a.display_name) m.set(a.account_id, a.display_name);
    return m;
  }, [accounts]);

  const accountOptions = useMemo<AccountOption[]>(() => {
    const ids = new Set<string>();
    for (const r of rows ?? []) if (r.account_id) ids.add(r.account_id);
    return [...ids]
      .map((id) => ({ id, label: accountMap.get(id) ?? `Account …${id.slice(-4)}` }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [rows, accountMap]);

  const summaryKey = `${effectiveMonth}__${accountId ?? ""}`;

  useEffect(() => {
    if (!effectiveMonth) return;
    let cancelled = false;
    const startedAt = Date.now();
    const params = new URLSearchParams({ month: effectiveMonth });
    if (accountId) params.set("account_id", accountId);

    authFetch(`/api/categories?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: CategorySummary[]) => {
        if (cancelled) return;
        const fetched = Array.isArray(data) ? data : [];
        const next = pending.overlaySummaries(fetched, budgets, effectiveMonth, accountId, startedAt);
        summariesRef.current = next;
        setSummaries(next);
        if (next !== fetched) setOverview((o) => (o ? overviewFromSummaries(o, next) : o));
      })
      .catch(() => {
        if (cancelled) return;
        summariesRef.current = [];
        setSummaries([]);
      });

    authFetch(`/api/dashboard/overview?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: DashboardOverview) => {
        if (cancelled) return;
        // Totals follow the (already overlaid) category list while writes are settling.
        setOverview(
          pending.hasRelevant(startedAt)
            ? overviewFromSummaries(data, summariesRef.current)
            : data
        );
      })
      .catch(() => {
        if (!cancelled) setOverview(null);
      });

    return () => {
      cancelled = true;
    };
    // budgets is read only to attach limits to categories created by an overlay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMonth, accountId, summaryKey, dataVersion, pending]);

  const spentByCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of summaries) m.set(s.category, s.spent);
    return m;
  }, [summaries]);

  // Y2K has a full transactions page, so it loads the whole month; Classic shows the latest few.
  const allRecent = ui === "y2k";
  const recentKey = `${effectiveMonth}__${accountId ?? ""}__${allRecent ? "all" : "latest"}`;

  useEffect(() => {
    if (!effectiveMonth) return;
    let cancelled = false;
    const startedAt = Date.now();
    const url = `/api/transactions/recent?month_year=${effectiveMonth}${
      accountId ? `&account_id=${encodeURIComponent(accountId)}` : ""
    }${allRecent ? "&all=1" : ""}`;
    authFetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: TransactionRow[]) => {
        if (!cancelled)
          setRecent({
            key: recentKey,
            rows: pending.overlayRows(Array.isArray(data) ? data : [], startedAt),
          });
      })
      .catch(() => {
        if (!cancelled) setRecent({ key: recentKey, rows: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveMonth, accountId, allRecent, recentKey, dataVersion, pending]);

  const recentRows = recent && recent.key === recentKey ? recent.rows : null;

  const handleSave = useCallback(
    async (category: string, limit: number, _isNew: boolean) => {
      setBudgets((prev) => {
        const next = new Map(prev);
        if (limit > 0) next.set(category, limit);
        else next.delete(category);
        return next;
      });
      setToast({
        id: Date.now(),
        message: `${prettyLabel(category)} budget saved`,
        tone: "success",
      });
      try {
        const res = await authFetch("/api/budget/limits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            primary_category: category,
            budget_limit: limit,
          }),
        });
        if (!res.ok) throw new Error();
        // Local state was already updated optimistically; reconcile in the background.
        void loadCategoryBudgets();
        return true;
      } catch {
        // Roll back to whatever the server has.
        void loadCategoryBudgets();
        setToast({
          id: Date.now(),
          message: "Couldn't save budget",
          tone: "error",
        });
        return false;
      }
    },
    [loadCategoryBudgets]
  );

  const handleSaveOverall = useCallback(
    async (limit: number, _isNew: boolean) => {
      setOverallBudget(limit > 0 ? limit : null);
      setToast({
        id: Date.now(),
        message: "Monthly budget saved",
        tone: "success",
      });
      try {
        const res = await authFetch("/api/budget/overall", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ budget_limit: limit }),
        });
        if (!res.ok) throw new Error();
        void loadOverall();
        return true;
      } catch {
        void loadOverall();
        setToast({
          id: Date.now(),
          message: "Couldn't save monthly budget",
          tone: "error",
        });
        return false;
      }
    },
    [loadOverall]
  );

  // Reflects a pending ignore/tag in the recent list, category totals and overview right
  // away. A failed write bumps dataVersion, which refetches the real numbers.
  const applyOptimistic = useCallback(
    (t: TransactionRow, after: SpendState, rowPatch: Partial<TransactionRow>) => {
      pending.begin(t, { ...t, ...rowPatch }, after, accountId);
      setRecent((prev) =>
        prev && {
          ...prev,
          rows: prev.rows.map((r) =>
            r.transaction_id === t.transaction_id ? { ...r, ...rowPatch } : r
          ),
        }
      );
      if (!effectiveMonth || transactionMonth(t) !== effectiveMonth.slice(0, 7)) return;
      const deltas = spendDeltas(t, after);
      if (deltas.length === 0) return;
      const next = applySpendDeltas(summariesRef.current, budgets, deltas);
      summariesRef.current = next;
      setSummaries(next);
      setOverview((o) => (o ? overviewFromSummaries(o, next) : o));
    },
    [effectiveMonth, budgets, pending, accountId]
  );

  const handleToggleIgnore = useCallback(
    async (t: TransactionRow, ignore: boolean) => {
      const transactionId = t.transaction_id;
      // A row in a separate event stays out of the totals whether or not it is ignored.
      applyOptimistic(
        t,
        { ...currentState(t), ignored: ignore || inSeparateEvent(t) },
        { is_ignored: ignore }
      );
      setToast({
        id: Date.now(),
        message: ignore ? "Transaction ignored" : "Transaction restored",
        tone: "success",
      });
      try {
        const res = await authFetch("/api/transactions/ignore", {
          method: ignore ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transaction_id: transactionId }),
        });
        if (!res.ok) throw new Error();
        // Totals/lists refetch once BigQuery has the write.
        pending.finish(transactionId);
        setDataVersion((v) => v + 1);
        return true;
      } catch {
        pending.fail(transactionId);
        setDataVersion((v) => v + 1); // undo the optimistic update
        setToast({
          id: Date.now(),
          message: ignore ? "Couldn't ignore transaction" : "Couldn't restore transaction",
          tone: "error",
        });
        return false;
      }
    },
    [applyOptimistic, pending]
  );

  const handleTagCategory = useCallback(
    async (t: TransactionRow, category: string | null) => {
      const transactionId = t.transaction_id;
      const after = taggedState(t, category);
      applyOptimistic(t, after, {
        pfc_primary: after.category,
        pfc_detailed: after.detailed,
        is_tagged: category !== null,
      });
      setToast({
        id: Date.now(),
        message: category ? `Tagged as ${prettyCategory(category)}` : "Tag removed",
        tone: "success",
      });
      try {
        const res = await authFetch("/api/transactions/category", {
          method: category ? "POST" : "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            category
              ? { transaction_id: transactionId, primary_category: category }
              : { transaction_id: transactionId }
          ),
        });
        if (!res.ok) throw new Error();
        pending.finish(transactionId);
        setDataVersion((v) => v + 1);
        return true;
      } catch {
        pending.fail(transactionId);
        setDataVersion((v) => v + 1); // undo the optimistic update
        setToast({
          id: Date.now(),
          message: category ? "Couldn't tag transaction" : "Couldn't remove tag",
          tone: "error",
        });
        return false;
      }
    },
    [applyOptimistic, pending]
  );

  // ---- Events -------------------------------------------------------------
  // Event writes run as one BigQuery transaction on the server, so once the request
  // returns, every total and list can simply be refetched.
  const refreshAfterEventWrite = useCallback(() => {
    void loadEvents();
    void load(false);
    setDataVersion((v) => v + 1);
  }, [loadEvents, load]);

  const eventError = useCallback(async (res: Response, fallback: string) => {
    const body: { error?: string } | null = await res.json().catch(() => null);
    return body?.error ?? fallback;
  }, []);

  const handleCreateEvent = useCallback(
    async (input: EventInput): Promise<string | null> => {
      try {
        const res = await authFetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        if (!res.ok) return await eventError(res, "Couldn't start the event");
        setStartSheetOpen(false);
        refreshAfterEventWrite();
        setToast({
          id: Date.now(),
          message: input.end_date ? `Added ${input.name}` : `Started ${input.name}`,
          tone: "success",
        });
        return null;
      } catch {
        return "Couldn't start the event";
      }
    },
    [eventError, refreshAfterEventWrite]
  );

  const handleUpdateEvent = useCallback(
    async (id: string, patch: EventPatch) => {
      try {
        const res = await authFetch(`/api/events/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          // The server defaults "end" to its own UTC day; send the viewer's local day.
          body: JSON.stringify(
            patch.end && patch.end_date === undefined ? { ...patch, end_date: localToday() } : patch
          ),
        });
        if (!res.ok) throw new Error(await eventError(res, "Couldn't update the event"));
        refreshAfterEventWrite();
        setToast({
          id: Date.now(),
          message: patch.end
            ? "Event ended"
            : patch.count_in_totals === undefined
              ? "Event updated"
              : patch.count_in_totals
                ? "Event now counts toward monthly totals"
                : "Event kept separate from monthly totals",
          tone: "success",
        });
        return true;
      } catch (e) {
        setToast({
          id: Date.now(),
          message: e instanceof Error ? e.message : "Couldn't update the event",
          tone: "error",
        });
        return false;
      }
    },
    [eventError, refreshAfterEventWrite]
  );

  const handleDeleteEvent = useCallback(
    async (id: string) => {
      try {
        const res = await authFetch(`/api/events/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!res.ok) throw new Error();
        refreshAfterEventWrite();
        setToast({ id: Date.now(), message: "Event deleted", tone: "success" });
        return true;
      } catch {
        setToast({ id: Date.now(), message: "Couldn't delete the event", tone: "error" });
        return false;
      }
    },
    [refreshAfterEventWrite]
  );

  // eventId null = take the transaction out of the event it is in.
  const setEventMembership = useCallback(
    async (transactionId: string, eventId: string | null) => {
      try {
        const res = await authFetch("/api/events/overrides", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            eventId
              ? { transaction_id: transactionId, mode: "include", event_id: eventId }
              : { transaction_id: transactionId, mode: "exclude" }
          ),
        });
        if (!res.ok) throw new Error();
        refreshAfterEventWrite();
        return true;
      } catch {
        setToast({ id: Date.now(), message: "Couldn't update the event", tone: "error" });
        return false;
      }
    },
    [refreshAfterEventWrite]
  );

  const handleMoveToEvent = useCallback(
    async (t: TransactionRow, eventId: string | null) => {
      const ok = await setEventMembership(t.transaction_id, eventId);
      if (ok) {
        const name = events?.find((e) => e.event_id === eventId)?.name;
        setToast({
          id: Date.now(),
          message: eventId ? `Moved to ${name ?? "event"}` : "Removed from event",
          tone: "success",
        });
      }
      return ok;
    },
    [setEventMembership, events]
  );

  const handleRemoveFromEvent = useCallback(
    async (transactionId: string) => {
      const ok = await setEventMembership(transactionId, null);
      if (ok) setToast({ id: Date.now(), message: "Removed from event", tone: "success" });
      return ok;
    },
    [setEventMembership]
  );

  const liveEvent = useMemo(() => events?.find((e) => e.live) ?? null, [events]);
  const eventList = events ?? [];

  const accountLabel = useCallback(
    (id: string) => accountMap.get(id) ?? `Account …${id.slice(-4)}`,
    [accountMap]
  );

  const openEvent = useCallback((id: string) => {
    setSelectedEventId(id);
    setView("events");
  }, []);

  const overallSpent = overview?.totalSpent ?? 0;

  const openCategory = useCallback(
    (category: string) =>
      setDrawer({ category, month: effectiveMonth, accountId }),
    [effectiveMonth, accountId]
  );

  const meta = VIEW_META[view];
  const loading = rows === null;
  const empty = !loading && (rows?.length ?? 0) === 0;

  const openStartSheet = (name = "") => {
    setStartName(name);
    setStartSheetOpen(true);
  };

  // Shown instead of any view until there is data to work with.
  const blocked = loadError && empty ? (
      <Card>
        <EmptyState
          icon={<Alert size={24} />}
          title="Couldn't load your data"
          message="We couldn't reach the spending API. Check that the dashboard is configured with BigQuery credentials, then retry."
        />
        <div className="flex justify-center pb-8">
          <Button variant="primary" onClick={() => load(true)}>
            Retry
          </Button>
        </div>
      </Card>
    ) : loading ? (
      <LoadingState />
    ) : empty ? (
      <Card>
        <EmptyState
          icon={<Alert size={24} />}
          title="No spending data yet"
          message="Once the pipeline syncs transactions into BigQuery, your spending and budgets will appear here."
        />
      </Card>
    ) : null;

  const overlays = (
    <>
      <TransactionsDrawer
        target={drawer}
        onClose={() => setDrawer(null)}
        version={dataVersion}
        pending={pending}
        onToggleIgnore={handleToggleIgnore}
        onTagCategory={handleTagCategory}
        events={eventList}
        onMoveToEvent={handleMoveToEvent}
      />
      {startSheetOpen && (
        <StartEventSheet
          accountOptions={accountOptions}
          initialName={startName}
          onClose={() => setStartSheetOpen(false)}
          onCreate={handleCreateEvent}
        />
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );

  if (ui === "y2k") {
    const filterProps = {
      months,
      month: effectiveMonth,
      onMonthChange: setMonth,
      accountOptions,
      accountId,
      onAccountChange: setAccountId,
      onRefresh: () => {
        void load(true);
        void loadEvents();
        setDataVersion((v) => v + 1);
      },
      refreshing,
    };
    const filters = <Filters {...filterProps} />;
    const actions = {
      events: eventList,
      onToggleIgnore: handleToggleIgnore,
      onTagCategory: handleTagCategory,
      onMoveToEvent: handleMoveToEvent,
    };
    return (
      <>
        <Y2KShell
          theme={theme}
          onSetTheme={setThemeMode}
          onSwitchUi={() => setUi("classic")}
          nav={{
            active: view,
            onSelect: (v) => {
              setSelectedEventId(null);
              setView(v);
            },
            onSignOut: () => signOut(auth),
          }}
        >
          <div key={view} className="animate-fade-in">
            {blocked ? (
              blocked
            ) : view === "overview" ? (
              <OverviewY2K
                key={`${effectiveMonth}__${accountId ?? ""}`}
                filters={
                  <Filters
                    {...filterProps}
                    event={{ live: liveEvent, onStart: () => openStartSheet(), onOpen: openEvent }}
                  />
                }
                month={effectiveMonth}
                summaries={summaries}
                overview={overview}
                recent={recentRows}
                accountId={accountId}
                onOpenCategory={openCategory}
                onViewCategories={() => setView("categories")}
                onViewTransactions={() => setView("transactions")}
                {...actions}
              />
            ) : view === "categories" ? (
              <>
                <Title>Categories</Title>
                <div className="mb-8 mt-5">{filters}</div>
                <CategoriesView month={effectiveMonth} summaries={summaries} onOpenCategory={openCategory} />
              </>
            ) : view === "transactions" ? (
              <TransactionsY2K filters={filters} rows={recentRows} {...actions} />
            ) : view === "events" ? (
              <>
                {!selectedEventId && (
                  <>
                    <EventsIntro onStart={openStartSheet} />
                    {liveEvent && (
                      <EventBar
                        event={liveEvent}
                        onOpen={() => openEvent(liveEvent.event_id)}
                        onEnd={() => handleUpdateEvent(liveEvent.event_id, { end: true })}
                      />
                    )}
                  </>
                )}
                <EventsView
                  events={events}
                  selectedId={selectedEventId}
                  onSelect={setSelectedEventId}
                  version={dataVersion}
                  accountLabel={accountLabel}
                  onStart={() => openStartSheet()}
                  onUpdate={handleUpdateEvent}
                  onDelete={handleDeleteEvent}
                  onRemoveTransaction={handleRemoveFromEvent}
                  onRefresh={filterProps.onRefresh}
                  refreshing={refreshing}
                />
              </>
            ) : (
              <BudgetsY2K
                filters={filters}
                categories={allCategories}
                budgets={budgets}
                spentByCategory={spentByCategory}
                overallBudget={overallBudget}
                overallSpent={overallSpent}
                onSave={handleSave}
                onSaveOverall={handleSaveOverall}
              />
            )}
          </div>
        </Y2KShell>
        {overlays}
      </>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <TopStrip
        theme={theme}
        onSetTheme={setThemeMode}
        onSignOut={() => signOut(auth)}
        onSwitchUi={() => setUi("y2k")}
      />

      <div className="flex min-w-0 flex-1">
        <Sidebar active={view} onSelect={setView} />

        <main className="w-full min-w-0 flex-1 pl-[max(1.25rem,var(--safe-l))] pr-[max(1.25rem,var(--safe-r))] pb-[calc(6rem+var(--safe-b))] pt-7 lg:px-10 lg:pb-12">
          <div className="mx-auto w-full max-w-6xl">
            {liveEvent && (
              <EventBar
                event={liveEvent}
                onOpen={() => openEvent(liveEvent.event_id)}
                onEnd={() => handleUpdateEvent(liveEvent.event_id, { end: true })}
              />
            )}
            <PageHeader
              title={meta.title}
              months={months}
              month={effectiveMonth}
              onMonthChange={setMonth}
              accountOptions={accountOptions}
              accountId={accountId}
              onAccountChange={setAccountId}
              onRefresh={() => {
                void load(true);
                void loadEvents();
              }}
              refreshing={refreshing}
              showFilters={view !== "events"}
              onStartEvent={liveEvent ? undefined : () => openStartSheet()}
            />
          </div>
          <div key={view} className="animate-fade-up mx-auto w-full max-w-6xl">
            {blocked ? (
              blocked
            ) : view === "overview" ? (
              <OverviewView
                month={effectiveMonth}
                summaries={summaries}
                overview={overview}
                recent={recentRows}
                accountId={accountId}
                onOpenCategory={openCategory}
                onViewAll={() => setView("categories")}
                onToggleIgnore={handleToggleIgnore}
                onTagCategory={handleTagCategory}
                events={eventList}
                onMoveToEvent={handleMoveToEvent}
              />
            ) : view === "categories" ? (
              <CategoriesView
                month={effectiveMonth}
                summaries={summaries}
                onOpenCategory={openCategory}
              />
            ) : view === "events" ? (
              <EventsView
                events={events}
                selectedId={selectedEventId}
                onSelect={setSelectedEventId}
                version={dataVersion}
                accountLabel={accountLabel}
                onStart={() => openStartSheet()}
                onUpdate={handleUpdateEvent}
                onDelete={handleDeleteEvent}
                onRemoveTransaction={handleRemoveFromEvent}
              />
            ) : (
              <BudgetsView
                month={effectiveMonth}
                categories={allCategories}
                budgets={budgets}
                spentByCategory={spentByCategory}
                overallBudget={overallBudget}
                overallSpent={overallSpent}
                onSave={handleSave}
                onSaveOverall={handleSaveOverall}
              />
            )}
          </div>
        </main>
      </div>

      <BottomNav active={view} onSelect={setView} />
      {overlays}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-7 w-28" />
            <Skeleton className="mt-2 h-3 w-20" />
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-56 w-full" />
      </Card>
    </div>
  );
}

function prettyLabel(category: string): string {
  return category
    .toLowerCase()
    .split("_")
    .map((w) => (w === "and" ? "&" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}
