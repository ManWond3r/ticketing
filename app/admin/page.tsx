import { Suspense } from "react";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/supabase-server";

async function Stats() {
  await requireAdmin();

  const [events, tickets, contestants, payments] = await Promise.all([
    supabaseAdmin.from("events").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("tickets").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("contestants").select("vote_total"),
    supabaseAdmin.from("transactions").select("amount").eq("status", "completed"),
  ]);

  const votes = (contestants.data ?? []).reduce((s, c) => s + Number(c.vote_total ?? 0), 0);
  const revenue = (payments.data ?? []).reduce((s, p) => s + Number(p.amount ?? 0), 0);

  const cards = [
    { label: "Events", value: String(events.count ?? 0) },
    { label: "Tickets sold", value: String(tickets.count ?? 0) },
    { label: "Votes", value: votes.toLocaleString() },
    { label: "Payments received", value: `KES ${revenue.toLocaleString()}` },
  ];

  return (
    <>
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">{c.label}</p>
            <p className="mt-2 text-2xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>
    </>
  );
}

export default function AdminHome() {
  return (
    <Suspense fallback={<p className="text-zinc-400">Loading...</p>}>
      <Stats />
    </Suspense>
  );
}