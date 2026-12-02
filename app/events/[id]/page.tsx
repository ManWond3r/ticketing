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
    .select("id, name, photo_url, vote_total")
    .eq("event_id", id)
    .eq("status", "approved")
    .order("vote_total", { ascending: false });

  const ranked = contestants ?? [];
  const votingOpen =
    event.vote_price && event.voting_ends_at && new Date(event.voting_ends_at) > new Date();

  return (
    <>
      <div className="h-64 w-full overflow-hidden rounded-2xl bg-zinc-800">
        {event.image_url && (
          <img src={event.image_url} alt={event.title} className="h-full w-full object-cover" />
        )}
      </div>

      <h1 className="mt-6 text-4xl font-bold">{event.title}</h1>
      <p className="mt-2 text-zinc-400">
        {new Date(event.starts_at).toLocaleString("en-KE", { dateStyle: "full", timeStyle: "short" })}
      </p>
      {event.venue && <p className="mt-1 text-zinc-400">Venue: {event.venue}</p>}
      {event.description && <p className="mt-4 text-zinc-300">{event.description}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <CheckoutButton
          eventId={event.id}
          type="ticket"
          unitPrice={Number(event.ticket_price)}
          label={`Buy ticket · KES ${Number(event.ticket_price).toLocaleString()}`}
          className="rounded-lg bg-[#d8b66a] px-6 py-3 font-semibold text-zinc-950"
        />
        {event.vote_price && (
          <Link
            href={`/vote/${event.id}`}
            className="rounded-lg border border-zinc-700 px-6 py-3 font-medium"
          >
            Go to voting page
          </Link>
        )}
        <Link
          href={`/register/${event.id}`}
          className="rounded-lg border border-[#d8b66a]/40 px-6 py-3 font-medium text-[#e1c477] hover:bg-[#d8b66a]/10"
        >
          Register as contestant
        </Link>
      </div>

      {ranked.length > 0 && (
        <section className="mt-12">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold">Contestants</h2>
            {votingOpen ? (
              <span className="rounded-full bg-purple-600 px-2 py-1 text-xs">VOTING OPEN</span>
            ) : (
              <span className="rounded-full bg-zinc-700 px-2 py-1 text-xs">VOTING CLOSED</span>
            )}
          </div>
          <ul className="mt-4 space-y-3">
            {ranked.map((c, i) => (
              <li key={c.id} className="flex items-center gap-4 rounded-xl bg-zinc-900 p-4">
                <span className="w-6 text-zinc-500">{i + 1}</span>
                <span className="flex-1 font-medium">{c.name}</span>
                <span className="text-zinc-400">{Number(c.vote_total ?? 0)} votes</span>
                {votingOpen && (
                  <CheckoutButton
                    eventId={event.id}
                    type="vote"
                    unitPrice={Number(event.vote_price)}
                    contestantId={c.id}
                    contestantName={c.name}
                    label={`Vote · KES ${Number(event.vote_price)}`}
                    className="rounded-lg border border-zinc-700 px-4 py-2 text-sm"
                  />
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
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/events" className="text-sm text-zinc-400 hover:text-white">
        ← All events
      </Link>
      <div className="mt-4">
        <Suspense fallback={<p className="text-zinc-400">Loading event...</p>}>
          <EventDetails params={params} />
        </Suspense>
      </div>
    </main>
  );
}
