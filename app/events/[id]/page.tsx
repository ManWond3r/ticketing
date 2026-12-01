import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import CheckoutButton from "@/components/CheckoutButton";

async function EventDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();

  if (!event) notFound();

  const { data: contestants } = await supabase
    .from("contestants")
    .select("id, name, photo_url")
    .eq("event_id", id);

  const { data: counts } = await supabase.rpc("get_vote_counts", { p_event_id: id });
  const votes = new Map<string, number>(
    (counts ?? []).map((c: { contestant_id: string; total_votes: number }) => [
      c.contestant_id,
      Number(c.total_votes),
    ])
  );

  const ranked = [...(contestants ?? [])].sort(
    (a, b) => (votes.get(b.id) ?? 0) - (votes.get(a.id) ?? 0)
  );
  const votingOpen =
    event.vote_price && event.voting_ends_at && new Date(event.voting_ends_at) > new Date();

  return (
    <>
      <div className="h-64 w-full rounded-2xl bg-zinc-800 overflow-hidden">
        {event.image_url && (
          <img src={event.image_url} alt={event.title} className="h-full w-full object-cover" />
        )}
      </div>

      <h1 className="mt-6 text-4xl font-bold">{event.title}</h1>
      <p className="mt-2 text-zinc-400">
        {new Date(event.starts_at).toLocaleString("en-KE", { dateStyle: "full", timeStyle: "short" })}
      </p>
      {event.description && <p className="mt-4 text-zinc-300">{event.description}</p>}

      <div className="mt-6 flex items-center gap-4">
        <button className="rounded-lg bg-purple-600 px-6 py-3 font-medium">
          Buy ticket · KES {Number(event.ticket_price).toLocaleString()}
        </button>
      </div>

      {ranked.length > 0 && (
        <section className="mt-12">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold">Contestants</h2>
            {votingOpen ? (
              <span className="text-xs rounded-full bg-purple-600 px-2 py-1">VOTING OPEN</span>
            ) : (
              <span className="text-xs rounded-full bg-zinc-700 px-2 py-1">VOTING CLOSED</span>
            )}
          </div>
          <ul className="mt-4 space-y-3">
            {ranked.map((c, i) => (
              <li key={c.id} className="flex items-center gap-4 rounded-xl bg-zinc-900 p-4">
                <span className="w-6 text-zinc-500">{i + 1}</span>
                <span className="flex-1 font-medium">{c.name}</span>
                <span className="text-zinc-400">{votes.get(c.id) ?? 0} votes</span>
                {votingOpen && (
                  <button className="rounded-lg border border-zinc-700 px-4 py-2 text-sm">
                    Vote · KES {Number(event.vote_price)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function EventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="min-h-screen bg-zinc-950 text-white px-6 py-12 max-w-3xl mx-auto">
      <Link href="/" className="text-sm text-zinc-400 hover:text-white">← All events</Link>
      <div className="mt-4">
        <Suspense fallback={<p className="text-zinc-400">Loading event...</p>}>
          <EventDetails params={params} />
        </Suspense>
      </div>
    </main>
  );
}