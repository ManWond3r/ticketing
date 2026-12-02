import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { data: tx, error: txError } = await supabaseAdmin
    .from("transactions")
    .select("status, type")
    .eq("id", id)
    .maybeSingle();
  if (txError) return NextResponse.json({ error: "Could not check payment status" }, { status: 500 });
  if (!tx) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let tickets: string[] = [];
  if (tx.status === "completed" && tx.type === "ticket") {
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .select("code")
      .eq("transaction_id", id);
    if (error) return NextResponse.json({ error: "Payment confirmed; ticket details are not available yet" }, { status: 503 });
    tickets = (data ?? []).map((t) => t.code);
    if (!tickets.length) {
      return NextResponse.json({ error: "Payment confirmed; ticket details are not available yet" }, { status: 503 });
    }
  }
  return NextResponse.json(
    { status: tx.status, type: tx.type, tickets },
    { headers: { "Cache-Control": "no-store, private" } }
  );
}
