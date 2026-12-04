import { Suspense } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import EventCard from "@/components/EventCard";

export const metadata = { title: "Events" };

type SearchParams = Promise<{ q?: string | string[] }>;

// Reads the search term, so it must sit inside <Suspense>
async function EventsView({ searchParams }: { searchParams: SearchParams }) {
  const { q } = await searchParams;
  const raw = Array.isArray(q) ? q[0] : q;
  const term = (raw ?? "").replace(/[%_,]/g, "").trim().slice(0, 60);

  let query = supabase
    .from("events")
    .select("id, title, image_url, ticket_price, vote_price, starts_at, voting_ends_at, venue")
    .eq("status", "published")
    .order("starts_at");
  if (term) query = query.ilike("title", `%${term}%`);

  const { data: events, error } = await query;
  if (error) console.error("Could not load public events", error.message);

  return (
    <>
      <form action="/events" className="mb-8 flex gap-3">
        <input
          name="q"
          defaultValue={term}
          placeholder="Search events..."
          className="w-full max-w-md rounded-lg bg-zinc-900 px-4 py-2 outline-none ring-1 ring-zinc-800 focus:ring-purple-600"
        />
        <button className="rounded-lg bg-[#d8b66a] px-5 py-2 font-semibold text-zinc-950">Search</button>
        {term && (
          <Link href="/events" className="rounded-lg border border-zinc-700 px-4 py-2">
            Clear
          </Link>
        )}
      </form>

      {error ? (
        <p role="alert" className="text-red-300">Events are temporarily unavailable. Please try again shortly.</p>
      ) : !events?.length ? (
        <p className="text-zinc-400">
          {term ? `No events match "${term}".` : "No events yet."}
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <EventCard key={e.id} e={e} />
          ))}
        </div>
      )}
    </>
  );
}

export default function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="events" className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">All events</h1>
      <Suspense fallback={<p className="text-zinc-400">Loading events...</p>}>
        <EventsView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
