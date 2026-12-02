import { Suspense } from "react";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/supabase-server";
import AdminContestantForm from "@/components/AdminContestantForm";

async function NewContestant() {
  await requireAdmin();
  const { data: events } = await supabaseAdmin
    .from("events")
    .select("id, title")
    .order("starts_at", { ascending: false });
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold">Add contestant</h1>
      <AdminContestantForm events={events ?? []} />
    </>
  );
}

export default function NewContestantPage() {
  return (
    <Suspense fallback={<p className="text-zinc-400">Loading...</p>}>
      <NewContestant />
    </Suspense>
  );
}