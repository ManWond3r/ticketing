import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  matchesImageSignature,
  normalisePhone,
  supportedImageExtension,
} from "@/lib/contestant-rules";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function registerContestant(req: Request) {
  const contentType = req.headers.get("content-type") ?? "";
  const contentLength = Number(req.headers.get("content-length"));
  const maxRequestBytes = contentType.includes("multipart/form-data")
    ? 4 * 1024 * 1024 + 64 * 1024
    : 16 * 1024;
  if (Number.isFinite(contentLength) && contentLength > maxRequestBytes) {
    return fail("Request is too large", 413);
  }
  // Enforce the cap while reading too: Content-Length is optional and can be
  // inaccurate, so it cannot be the only protection against oversized bodies.
  if (!req.body) return fail("Invalid request");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxRequestBytes) {
        await reader.cancel();
        return fail("Request is too large", 413);
      }
      chunks.push(value);
    }
  } catch {
    return fail("Could not read request", 400);
  }
  const boundedBody = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  const boundedRequest = new Request(req.url, {
    method: "POST",
    headers: req.headers,
    body: boundedBody,
  });
  let nameInput: FormDataEntryValue | null;
  let phoneInput: FormDataEntryValue | null;
  let eventInput: FormDataEntryValue | null;
  let categoryInput: FormDataEntryValue | null;
  let photoInput: FormDataEntryValue | null = null;
  if (contentType.includes("multipart/form-data")) {
    const form = await boundedRequest.formData().catch(() => null);
    if (!form) return fail("Invalid request");
    nameInput = form.get("name");
    phoneInput = form.get("phone");
    eventInput = form.get("eventId");
    categoryInput = form.get("categoryId");
    photoInput = form.get("photo");
  } else {
    const body = await boundedRequest.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid request");
    nameInput = typeof body.name === "string" ? body.name : null;
    phoneInput = typeof body.phone === "string" ? body.phone : null;
    eventInput = typeof body.eventId === "string" ? body.eventId : null;
    categoryInput = typeof body.categoryId === "string" ? body.categoryId : null;
  }

  const name = typeof nameInput === "string" ? nameInput.trim() : "";
  const phone = normalisePhone(typeof phoneInput === "string" ? phoneInput : "");
  const eventId = typeof eventInput === "string" ? eventInput.trim() : "";
  const categoryId = typeof categoryInput === "string" && categoryInput ? categoryInput : null;
  if (!(photoInput instanceof File) || photoInput.size === 0) return fail("Choose a contestant photograph");
  const extension = supportedImageExtension(photoInput.type);
  if (!extension) return fail("Photo must be a JPEG, PNG or WebP image");
  if (photoInput.size > 4 * 1024 * 1024) return fail("Photo must be under 4 MB");

  if (name.length < 2 || name.length > 60) return fail("Enter your name (2 to 60 characters)");
  if (!phone) return fail("Enter a valid Safaricom number, e.g. 0712345678");
  if (!eventId) return fail("Event not found", 404);

  const { data: event, error: eventError } = await supabaseAdmin
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("status", "published")
    .maybeSingle();
  if (eventError) return fail("Could not verify the event. Try again.", 500);
  if (!event) return fail("Event not found", 404);

  const { data: categories, error: categoryError } = await supabaseAdmin
    .from("contest_categories")
    .select("id")
    .eq("event_id", event.id);
  if (categoryError) return fail("Could not load event categories. Try again.", 500);
  if (categories.length && !categories.some((category) => category.id === categoryId)) {
    return fail("Please choose a category");
  }

  const { count, error: duplicateCheckError } = await supabaseAdmin
    .from("contestants")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event.id)
    .eq("phone", phone);
  if (duplicateCheckError) return fail("Could not verify your registration. Try again.", 500);
  if (count) return fail("This number is already registered for this event", 409);

  const bytes = Buffer.from(await photoInput.arrayBuffer());
  if (!matchesImageSignature(photoInput.type, bytes)) return fail("The uploaded file is not a valid image");
  const photoPath = `events/${event.id}/contestants/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from("images")
    .upload(photoPath, bytes, { contentType: photoInput.type });
  if (uploadError) return fail("Could not upload the photograph. Please try again.", 500);
  const photoUrl = supabaseAdmin.storage.from("images").getPublicUrl(photoPath).data.publicUrl;

  const { error: insertError } = await supabaseAdmin.from("contestants").insert({
    event_id: event.id,
    name,
    phone,
    photo_url: photoUrl,
    category_id: categories.length ? categoryId : null,
    status: "pending",
  });
  if (insertError) {
    try {
      const { error: cleanupError } = await supabaseAdmin.storage.from("images").remove([photoPath]);
      if (cleanupError) console.error("Could not clean up unlinked registration photo");
    } catch {
      console.error("Could not clean up unlinked registration photo");
    }
    // The database unique constraint is the race-safe duplicate guard when configured.
    if (insertError.code === "23505") return fail("This number is already registered for this event", 409);
    return fail("Could not save your entry. Try again.", 500);
  }

  return NextResponse.json({ ok: true });
}
