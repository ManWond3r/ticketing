import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import Hero from "@/components/Hero";
import HowItWorks from "@/components/HowItWorks";
import HostCta from "@/components/HostCta";

async function EventList() {
  const { data: events, error } = await supabase
    .from("events")
    .select("id, title, image_url, ticket_price, vote_price, starts_at, voting_ends_at")
    .eq("status", "published")
    .order("starts_at");

  if (error) console.error(error);

  if (!events?.length) {
    return <p className="text-zinc-400">No events yet.</p>;
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((e) => (
        <article key={e.id} className="rounded-2xl overflow-hidden bg-zinc-900">
          <div className="h-48 w-full bg-zinc-800">
            {e.image_url && (
              <img src={e.image_url} alt={e.title} className="h-full w-full object-cover" />
            )}
          </div>
          <div className="p-4 space-y-2">
            {e.vote_price && e.voting_ends_at && new Date(e.voting_ends_at) > new Date() && (
              <span className="text-xs rounded-full bg-purple-600 px-2 py-1">VOTING OPEN</span>
            )}
            <h2 className="text-xl font-semibold">
              <Link href={`/events/${e.id}`}>{e.title}</Link>
            </h2>
            <p className="text-sm text-zinc-400">
              {new Date(e.starts_at).toLocaleDateString("en-KE", { dateStyle: "medium" })}
              {" · "}KES {Number(e.ticket_price).toLocaleString()}
            </p>
            <div className="flex gap-2 pt-2">
              <Link href={`/events/${e.id}`} className="flex-1 rounded-lg bg-purple-600 py-2 text-center font-medium">
                Buy ticket
              </Link>
              {e.vote_price && (
                <Link href={`/events/${e.id}`} className="flex-1 rounded-lg border border-zinc-700 py-2 text-center">
                  Vote
                </Link>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <section id="events" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="mb-8 text-3xl font-bold">Upcoming events</h2>
        <Suspense fallback={<p className="text-zinc-400">Loading events...</p>}>
          <EventList />
        </Suspense>
      </section>
      <HowItWorks />
      <HostCta />
    </>
  );
}