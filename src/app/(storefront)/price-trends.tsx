"use client";
import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMarketPrice } from "./market-price-context";

type Range = "daily" | "weekly" | "monthly";
const ranges: { id: Range; label: string }[] = [
  { id: "daily", label: "روزانه" },
  { id: "weekly", label: "هفتگی" },
  { id: "monthly", label: "ماهانه" },
];

export default function PriceTrends({ showChart, chartType, chartColor }: { showChart?: boolean, chartType?: string, chartColor?: string }) {
  const [range, setRange] = useState<Range>("weekly");
  const [history, setHistory] = useState<Array<{ label: string; price: number }>>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { error } = useMarketPrice();

  useEffect(() => {
    if (!showChart) return;
    const controller = new AbortController();

    fetch(`/api/gold-history?range=${range}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = (await response.json()) as {
          samples?: Array<{ observedAt?: unknown; price?: unknown }>;
          error?: unknown;
        };
        if (!response.ok) {
          throw new Error(
            typeof payload.error === "string"
              ? payload.error
              : "تاریخچه قیمت در دسترس نیست.",
          );
        }
        const samples = payload.samples ?? [];
        const formatter =
          range === "daily"
            ? new Intl.DateTimeFormat("fa-IR", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : new Intl.DateTimeFormat("fa-IR", {
                month: "short",
                day: "numeric",
              });
        setHistory(
          samples.flatMap((sample) => {
            const observedAt = Number(sample.observedAt);
            const price = Number(sample.price);
            if (
              !Number.isFinite(observedAt) ||
              !Number.isFinite(price) ||
              price <= 0
            ) {
              return [];
            }
            return [
              {
                label: formatter.format(new Date(observedAt * 1000)),
                price,
              },
            ];
          }),
        );
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }
        setHistoryError(
          requestError instanceof Error
            ? requestError.message
            : "تاریخچه قیمت در دسترس نیست.",
        );
        setHistory([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [range, showChart]);

  if (!showChart) return null;

  const color = chartColor || "var(--color-primary)";

  return (
    <section className="rounded-2xl border border-[var(--color-border)]/[0.07] bg-[var(--color-surface)] p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color }}>روند بازار</p>
          <h2 className="mt-2 text-xl font-semibold">تغییرات قیمت طلای ۱۸ عیار</h2>
          <p className="mt-1 text-xs text-[var(--color-muted)]">بر پایه تاریخچه ثبت‌شده قیمت طلا</p>
        </div>
        <div aria-label="بازه نمودار" className="flex rounded-xl border border-[var(--color-border)]/[0.08] p-1" role="group">
          {ranges.map((item) => (
            <button
              aria-pressed={range === item.id}
              className={`rounded-lg px-3 py-2 text-xs transition ${range === item.id ? "font-semibold" : "hover:opacity-80"}`}
              key={item.id}
              onClick={() => {
                if (range === item.id) return;
                setLoading(true);
                setHistoryError(null);
                setHistory([]);
                setRange(item.id);
              }}
              style={range === item.id ? { backgroundColor: color, color: "#000" } : { color: "var(--color-muted)" }}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {!history.length ? (
        <p aria-live="polite" className={`mt-8 text-sm ${historyError || error ? "text-red-300" : "text-[var(--color-muted)]"}`}>{historyError || (loading ? "در حال دریافت تاریخچه..." : "برای این بازه داده‌ای ثبت نشده است.")}</p>
      ) : (
      <div className="mt-6 h-64 min-w-0" dir="ltr">
        <ResponsiveContainer height="100%" width="100%">
          {chartType === "bar" ? (
            <BarChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.07)" strokeDasharray="3 5" />
              <XAxis axisLine={false} dataKey="label" tick={{ fill: "var(--color-muted)", fontSize: 10 }} tickLine={false} minTickGap={20} />
              <YAxis axisLine={false} domain={["dataMin - 10000", "dataMax + 10000"]} orientation="right" tick={{ fill: "var(--color-muted)", fontSize: 10 }} tickFormatter={(v: number) => v.toLocaleString("fa-IR")} tickLine={false} width={65} />
              <Tooltip contentStyle={{ background: "var(--color-surface)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, color: "var(--color-text)" }} formatter={(v) => [`${Number(v).toLocaleString("fa-IR")} تومان`, "قیمت"]} />
              <Bar dataKey="price" fill={color} radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: 8 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.07)" strokeDasharray="3 5" />
              <XAxis axisLine={false} dataKey="label" tick={{ fill: "var(--color-muted)", fontSize: 10 }} tickLine={false} minTickGap={20} />
              <YAxis axisLine={false} domain={["dataMin - 10000", "dataMax + 10000"]} orientation="right" tick={{ fill: "var(--color-muted)", fontSize: 10 }} tickFormatter={(v: number) => v.toLocaleString("fa-IR")} tickLine={false} width={65} />
              <Tooltip contentStyle={{ background: "var(--color-surface)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, color: "var(--color-text)" }} formatter={(v) => [`${Number(v).toLocaleString("fa-IR")} تومان`, "قیمت"]} />
              <Line activeDot={{ r: 5, fill: color, stroke: "var(--color-surface)", strokeWidth: 2 }} dataKey="price" dot={false} isAnimationActive stroke={color} strokeWidth={2.5} type="monotone" />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      )}
    </section>
  );
}
