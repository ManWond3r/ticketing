import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/supabase-server";
import AdminEventForm from "@/components/AdminEventForm";

async function EditEvent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { data: event } = await supabaseAdmin.from("events").select("*").eq("id", id).maybeSingle();
  if (!event) notFound();
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold">Edit event</h1>
      <AdminEventForm event={event} />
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