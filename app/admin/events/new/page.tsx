import { Suspense } from "react";
import { requireAdmin } from "@/lib/supabase-server";
import AdminEventForm from "@/components/AdminEventForm";

async function NewEvent() {
  await requireAdmin();
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold">New event</h1>
      <AdminEventForm />
    </>
  );
}

export default function NewEventPage() {
  return (
    <Suspense fallback={<p className="text-zinc-400">Loading...</p>}>
      <NewEvent />
    </Suspense>
  );
}