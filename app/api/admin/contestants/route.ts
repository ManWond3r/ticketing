import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getAdminUser } from "@/lib/supabase-server";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Codes look like C001, C002... counted per event
async function nextCode(eventId: string) {
  const { data, error } = await supabaseAdmin
    .from("contestants")
    .select("code")
    .eq("event_id", eventId)
    .not("code", "is", null);
  if (error) throw new Error("Could not generate a contestant code");
  const max = (data ?? []).reduce((m, r) => {
    const n = parseInt(String(r.code).replace(/\D/g, ""), 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `C${String(max + 1).padStart(3, "0")}`;
}

async function uploadPhoto(
  photo: FormDataEntryValue | null
): Promise<{ url: string | null } | { error: string }> {
  if (!(photo instanceof File) || photo.size === 0) return { url: null as string | null };
  const allowedTypes: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const ext = allowedTypes[photo.type];
  if (!ext) return { error: "Photo must be a JPEG, PNG, or WebP image" };
  if (photo.size > 4 * 1024 * 1024) return { error: "Photo must be under 4 MB" };
  const bytes = Buffer.from(await photo.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp =
    bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!(isJpeg || isPng || isWebp)) return { error: "The uploaded file is not a valid JPEG, PNG, or WebP image" };
  const path = `contestants/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabaseAdmin.storage
    .from("images")
    .upload(path, bytes, { contentType: photo.type });
  if (error) return { error: "Photo upload failed. Check the image storage configuration and try again." };
  return { url: supabaseAdmin.storage.from("images").getPublicUrl(path).data.publicUrl };
}

// Add a contestant (approved straight away) or edit one
export async function POST(req: Request) {
  if (!(await getAdminUser())) return fail("Not allowed", 401);
  const form = await req.formData().catch(() => null);
  if (!form) return fail("Invalid request");

  const id = String(form.get("id") ?? "");
  const eventId = String(form.get("event_id") ?? "");
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 60) return fail("Enter a name (2 to 60 characters)");

  if (id) {
    const { data: existing, error } = await supabaseAdmin
      .from("contestants")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (error) return fail("Could not load contestant. Try again.", 500);
    if (!existing) return fail("Contestant not found", 404);
  } else {
    if (!eventId) return fail("Choose an event");
    const { data: event, error } = await supabaseAdmin
      .from("events")
      .select("id")
      .eq("id", eventId)
      .maybeSingle();
    if (error) return fail("Could not load event. Try again.", 500);
    if (!event) return fail("Choose a valid event");
  }

  const photo = await uploadPhoto(form.get("photo"));
  if ("error" in photo) return fail(photo.error, 400);

  if (id) {
    const fields: Record<string, unknown> = { name };
    if (photo.url) fields.photo_url = photo.url;
    const { data: updated, error } = await supabaseAdmin
      .from("contestants")
      .update(fields)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) return fail("Could not update contestant. Try again.", 500);
    if (!updated) return fail("Contestant not found", 404);
    return NextResponse.json({ ok: true });
  }

  try {
    const { error } = await supabaseAdmin.from("contestants").insert({
      event_id: eventId,
      name,
      photo_url: photo.url,
      status: "approved",
      code: await nextCode(eventId),
    });
    if (error) return fail("Could not add contestant. Try again.", error.code === "23505" ? 409 : 500);
  } catch {
    return fail("Could not add contestant. Try again.", 500);
  }
  return NextResponse.json({ ok: true });
}

// Approve a pending entry and give it a code
export async function PATCH(req: Request) {
  if (!(await getAdminUser())) return fail("Not allowed", 401);
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string" || !body.id.trim()) return fail("Missing id");

  const { data: c, error: lookupError } = await supabaseAdmin
    .from("contestants")
    .select("id, event_id, code")
    .eq("id", body.id.trim())
    .maybeSingle();
  if (lookupError) return fail("Could not load contestant. Try again.", 500);
  if (!c) return fail("Not found", 404);

  try {
    const { data: updated, error } = await supabaseAdmin
      .from("contestants")
      .update({ status: "approved", code: c.code ?? (await nextCode(c.event_id)) })
      .eq("id", c.id)
      .select("id")
      .maybeSingle();
    if (error) return fail("Could not approve contestant. Try again.", 500);
    if (!updated) return fail("Contestant not found", 404);
  } catch {
    return fail("Could not approve contestant. Try again.", 500);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await getAdminUser())) return fail("Not allowed", 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Missing id");

  const { data: contestant, error: lookupError } = await supabaseAdmin
    .from("contestants")
    .select("id, vote_total")
    .eq("id", id)
    .maybeSingle();
  if (lookupError) return fail("Could not verify contestant. Try again.", 500);
  if (!contestant) return fail("Contestant not found", 404);
  if (Number(contestant.vote_total ?? 0) > 0) {
    return fail("Contestants with votes cannot be deleted. Change their status instead.", 409);
  }

  const { error } = await supabaseAdmin.from("contestants").delete().eq("id", id);
  if (error) return fail("Could not delete. A contestant who has votes cannot be removed.", 409);
  return NextResponse.json({ ok: true });
}
