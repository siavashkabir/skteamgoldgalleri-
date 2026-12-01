"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function AnalyticsChart({ data }: { data: { date: string; amount: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs><linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#d6ad56" stopOpacity={0.8}/><stop offset="95%" stopColor="#d6ad56" stopOpacity={0}/></linearGradient></defs>
          <CartesianGrid stroke="#ffffff12" strokeDasharray="3 3" />
          <XAxis dataKey="date" stroke="#969387" />
          <YAxis stroke="#969387" />
          <Tooltip />
          <Area type="monotone" dataKey="amount" stroke="#d6ad56" fill="url(#revenue)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
