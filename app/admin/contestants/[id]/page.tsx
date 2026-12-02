import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/supabase-server";
import AdminContestantForm from "@/components/AdminContestantForm";

async function EditContestant({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { data: c } = await supabaseAdmin
    .from("contestants")
    .select("id, name, photo_url")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold">Edit contestant</h1>
      <AdminContestantForm contestant={c} />
    </>
  );
}

export default function EditContestantPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-zinc-400">Loading...</p>}>
      <EditContestant params={params} />
    </Suspense>
  );
}