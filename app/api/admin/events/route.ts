import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getAdminUser } from "@/lib/supabase-server";
import { matchesImageSignature, supportedImageExtension } from "@/lib/contestant-rules";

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
  if (!Number.isSafeInteger(ticketPrice) || ticketPrice <= 0) return fail("Enter a whole KES ticket price above 0");
  if (votePrice !== null && (!Number.isSafeInteger(votePrice) || votePrice <= 0)) {
    return fail("Enter a whole KES vote price, or leave it empty for no voting");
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

  let posterPath: string | null = null;
  const poster = form.get("poster");
  if (poster instanceof File && poster.size > 0) {
    const extension = supportedImageExtension(poster.type);
    if (!extension) return fail("Poster must be a JPEG, PNG or WebP image");
    if (poster.size > 4 * 1024 * 1024) return fail("Poster must be under 4 MB");
    const bytes = Buffer.from(await poster.arrayBuffer());
    if (!matchesImageSignature(poster.type, bytes)) return fail("The uploaded file is not a valid image");
    posterPath = `events/${crypto.randomUUID()}.${extension}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("images")
      .upload(posterPath, bytes, { contentType: poster.type });
    if (upErr) return fail(`Poster upload failed: ${upErr.message}`, 500);
    fields.image_url = supabaseAdmin.storage.from("images").getPublicUrl(posterPath).data.publicUrl;
  }

  const cleanupPoster = async () => {
    if (!posterPath) return;
    try {
      const { error } = await supabaseAdmin.storage.from("images").remove([posterPath]);
      if (error) console.error("Could not clean up unlinked event poster");
    } catch {
      console.error("Could not clean up unlinked event poster");
    }
  };

  if (id) {
    const { data: updated, error } = await supabaseAdmin
      .from("events")
      .update(fields)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) {
      await cleanupPoster();
      return fail("Could not update event. Try again.", 500);
    }
    if (!updated) {
      await cleanupPoster();
      return fail("Event not found", 404);
    }
  } else {
    const { error } = await supabaseAdmin
      .from("events")
      .insert({ ...fields, organizer_id: admin.id });
    if (error) {
      await cleanupPoster();
      return fail("Could not create event. Try again.", 500);
    }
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
