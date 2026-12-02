import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getAdminUser } from "@/lib/supabase-server";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// The form sends Nairobi time (UTC+3) without a timezone, so add it here
function toIso(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const d = new Date(`${s}:00+03:00`);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export async function POST(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return fail("Not allowed", 401);

  const form = await req.formData().catch(() => null);
  if (!form) return fail("Invalid request");

  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const ticketPrice = Number(form.get("ticket_price"));
  const votePriceRaw = String(form.get("vote_price") ?? "").trim();
  const votePrice = votePriceRaw ? Number(votePriceRaw) : null;
  const startsAt = toIso(form.get("starts_at"));
  const votingEndsAt = toIso(form.get("voting_ends_at"));
  const status = String(form.get("status") ?? "draft");

  if (title.length < 2) return fail("Enter a title");
  if (!Number.isFinite(ticketPrice) || ticketPrice <= 0) return fail("Enter a ticket price above 0");
  if (votePrice !== null && (!Number.isFinite(votePrice) || votePrice <= 0)) {
    return fail("Enter a valid vote price, or leave it empty for no voting");
  }
  if (!startsAt) return fail("Enter the event date and time");
  if (votePrice !== null && !votingEndsAt) return fail("Enter when voting ends");
  if (!["draft", "published"].includes(status)) return fail("Invalid status");

  const fields: Record<string, unknown> = {
    title,
    description: String(form.get("description") ?? "").trim() || null,
    venue: String(form.get("venue") ?? "").trim() || null,
    ticket_price: ticketPrice,
    vote_price: votePrice,
    starts_at: startsAt,
    voting_ends_at: votePrice !== null ? votingEndsAt : null,
    status,
  };

  const poster = form.get("poster");
  if (poster instanceof File && poster.size > 0) {
    if (!poster.type.startsWith("image/")) return fail("Poster must be an image");
    if (poster.size > 4 * 1024 * 1024) return fail("Poster must be under 4 MB");
    const ext =
      (poster.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) ||
      "jpg";
    const path = `events/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("images")
      .upload(path, Buffer.from(await poster.arrayBuffer()), { contentType: poster.type });
    if (upErr) return fail(`Poster upload failed: ${upErr.message}`, 500);
    fields.image_url = supabaseAdmin.storage.from("images").getPublicUrl(path).data.publicUrl;
  }

  if (id) {
    const { error } = await supabaseAdmin.from("events").update(fields).eq("id", id);
    if (error) return fail(error.message, 500);
  } else {
    const { error } = await supabaseAdmin
      .from("events")
      .insert({ ...fields, organizer_id: admin.id });
    if (error) return fail(error.message, 500);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return fail("Not allowed", 401);

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Missing id");

  const { error } = await supabaseAdmin.from("events").delete().eq("id", id);
  if (error) return fail("Could not delete. If it has payments, set it to draft instead.", 409);
  return NextResponse.json({ ok: true });
}