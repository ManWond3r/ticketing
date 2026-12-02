import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import RegisterForm from "@/components/RegisterForm";

async function RegisterView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: event } = await supabase
    .from("events")
    .select("id, title")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  if (!event) notFound();

  const { data: categories } = await supabase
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
      <RegisterForm eventId={event.id} categories={categories ?? []} />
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
