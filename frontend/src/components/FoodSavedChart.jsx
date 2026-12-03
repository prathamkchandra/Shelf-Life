import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatPercent } from '../utils/format.js';

function formatChartDate(value) {
  if (!value) return '';
  const str = String(value);
  // Handle YYYY-MM-DD or MM-DD (prepend current year)
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(str)
    ? str
    : /^\d{2}-\d{2}$/.test(str)
      ? `${new Date().getFullYear()}-${str}`
      : str;
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return str;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-stone-200 bg-white/95 px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-stone-800">{formatChartDate(label || point.date)}</p>
      <p className="text-emerald-700 mt-1">Food saved: {formatPercent(point.saveRate)}</p>
      <p className="text-stone-500">Consumed: {point.consumed} · Wasted: {point.wasted}</p>
    </div>
  );
}

export default function FoodSavedChart({ data = [], loading }) {
  const chartData = useMemo(
    () => (Array.isArray(data) ? data : []).map((d) => ({ ...d })),
    [data]
  );

  return (
    <section className="surface p-5 w-full" aria-labelledby="food-saved-chart-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="food-saved-chart-title" className="text-sm font-semibold text-stone-800">
            Food Saved % over time
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">Last 30 days of resolved items</p>
        </div>
      </div>

      <div className="mt-4 w-full">
        {loading ? (
          <div className="h-[260px] w-full animate-pulse rounded-xl bg-stone-100" />
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="saveRateFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatChartDate}
                tick={{ fontSize: 11, fill: '#78716c' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={20}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip content={<ChartTooltip />} labelFormatter={formatChartDate} />
              <Area type="monotone" dataKey="saveRate" stroke="#059669" strokeWidth={2.5} fill="url(#saveRateFill)" activeDot={{ r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
