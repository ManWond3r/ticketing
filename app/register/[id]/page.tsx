import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import RegisterForm from "@/components/RegisterForm";

async function RegisterView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, title")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  if (eventError) {
    console.error("Could not load registration event", eventError.message);
    return <p role="alert" className="rounded-xl bg-zinc-900 p-5 text-red-300">Registration is temporarily unavailable. Please try again shortly.</p>;
  }
  if (!event) notFound();

  const { data: categories, error: categoryError } = await supabase
    .from("contest_categories")
    .select("id, name")
    .eq("event_id", id)
    .order("sort_order");

  return (
    <>
      <Link href={`/events/${event.id}`} className="text-sm text-zinc-400 hover:text-white">
        ← Back to event
      </Link>
      <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Register as a contestant</h1>
      <p className="mt-2 text-zinc-400">{event.title}</p>
      <section className="mt-7 max-w-2xl rounded-2xl border border-[#d8b66a]/20 bg-white/[0.03] p-5 sm:p-6">
        <h2 className="font-semibold text-[#e1c477]">Before you submit</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-300">
          <li>Use your accurate full name and a phone number you can be reached on.</li>
          <li>Choose the category that best matches your entry when categories are available.</li>
          <li>Upload a clear, recent portrait in good lighting. Keep your face visible and use JPEG, PNG or WebP under 4 MB.</li>
          <li>Your submission is reviewed by the organizer before it appears publicly for voting.</li>
        </ul>
      </section>
      {categoryError ? (
        <p role="alert" className="mt-6 text-sm text-red-300">Event categories could not be loaded. Please try again later.</p>
      ) : (
        <RegisterForm eventId={event.id} categories={categories ?? []} />
      )}
    </>
  );
}

export default function RegisterPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Suspense fallback={<p className="text-zinc-400">Loading...</p>}>
        <RegisterView params={params} />
      </Suspense>
    </main>
  );
}
