"use client";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "./providers";

// Checked for colour-blind separation and 3:1 contrast on white.
const SERIES = ["#008C7E", "#C2462B", "#4A5FC1", "#A97100"];
const AXIS = { fontSize: 12, fill: "#55656B" };

function Table({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  const t = useT();
  return (
    <details className="mt-2">
      <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium text-teal-700">{t("Show as a table")}</summary>
      <div className="max-h-60 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{columns.map((c) => <th key={c} className="pr-3">{c}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="pr-3">{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

export function TrendChart({ title, data, series }: { title: string; data: Record<string, string | number>[]; series: { key: string; label: string }[] }) {
  const t = useT();
  return (
    <figure className="card p-4">
      <figcaption className="mb-2 font-semibold">{title}</figcaption>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 224 }}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid stroke="#E3E6E1" vertical={false} />
            <XAxis dataKey="day" tick={AXIS} tickLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
            {series.map((s, i) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={SERIES[i]} strokeWidth={2} dot={false} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <Table columns={[t("Day"), ...series.map((s) => s.label)]} rows={data.map((d) => [d.day, ...series.map((s) => d[s.key])])} />
    </figure>
  );
}

export function BarsChart({ title, data, label }: { title: string; data: { name: string; value: number }[]; label: string }) {
  const t = useT();
  return (
    <figure className="card p-4">
      <figcaption className="mb-2 font-semibold">{title}</figcaption>
      <div style={{ height: Math.max(180, data.length * 34) }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 224 }}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={110} tick={AXIS} tickLine={false} />
            <Tooltip cursor={{ fill: "#EDF7F6" }} />
            <Bar dataKey="value" name={label} fill={SERIES[0]} radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false}>
              <LabelList dataKey="value" position="right" style={AXIS} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Table columns={[t("Name"), label]} rows={data.map((d) => [d.name, d.value])} />
    </figure>
  );
}
