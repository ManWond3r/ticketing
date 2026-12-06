import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireAdminOrOrganizer } from "@/lib/supabase-server";

async function DashboardDestination(): Promise<never> {
  const context = await requireAdminOrOrganizer();
  redirect(context.role === "admin" ? "/admin" : "/organizer");
}

export default function DashboardRedirect() {
  return (
    <Suspense fallback={<p className="p-8 text-zinc-400">Loading dashboard...</p>}>
      <DashboardDestination />
    </Suspense>
  );
}
