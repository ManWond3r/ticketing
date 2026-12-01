import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: tx } = await supabaseAdmin
    .from("transactions")
    .select("status, type")
    .eq("id", id)
    .maybeSingle();
  if (!tx) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let tickets: string[] = [];
  if (tx.status === "completed" && tx.type === "ticket") {
    const { data } = await supabaseAdmin.from("tickets").select("code").eq("transaction_id", id);
    tickets = (data ?? []).map((t) => t.code);
  }
  return NextResponse.json({ status: tx.status, type: tx.type, tickets });
}