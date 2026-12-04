import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/supabase-server";
import AdminEventForm from "@/components/AdminEventForm";
import AdminCategoryManager from "@/components/AdminCategoryManager";

async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { data: event, error } = await supabaseAdmin.from("events").select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error("Could not load event for editing", error.message);
    return <p role="alert" className="text-red-300">Event details could not be loaded. Please try again.</p>;
  }
  if (!event) notFound();
  const { data: categories, error: categoryError } = await supabaseAdmin
    .from("contest_categories")
    .select("id, name")
    .eq("event_id", id)
    .order("sort_order");
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold">Edit event</h1>
      <AdminEventForm event={event} />
      {categoryError ? (
        <p role="alert" className="mt-8 text-sm text-red-300">Event categories could not be loaded.</p>
      ) : (
        <AdminCategoryManager eventId={event.id} categories={categories ?? []} />
      )}
    </>
  );
}

export default function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-zinc-400">Loading...</p>}>
      <EditEvent params={params} />
    </Suspense>
  );
}
