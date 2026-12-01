"use client";

import { useEffect, useState } from "react";

export default function Countdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);

  if (now === null) return <div className="h-20" />;

  const diff = new Date(endsAt).getTime() - now;
  if (diff <= 0) return <p className="text-zinc-400">Voting has ended</p>;

  const parts = [
    { label: "Days", value: Math.floor(diff / 86400000) },
    { label: "Hours", value: Math.floor(diff / 3600000) % 24 },
    { label: "Mins", value: Math.floor(diff / 60000) % 60 },
    { label: "Secs", value: Math.floor(diff / 1000) % 60 },
  ];

  return (
    <div className="flex gap-3">
      {parts.map((p) => (
        <div key={p.label} className="w-16 rounded-xl bg-zinc-900 py-3 text-center">
          <p className="text-2xl font-bold">{String(p.value).padStart(2, "0")}</p>
          <p className="text-xs text-zinc-400">{p.label}</p>
        </div>
      ))}
    </div>
  );
}