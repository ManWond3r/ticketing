import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalisePhone } from "@/lib/contestant-rules";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function registerContestant(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid request");

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = normalisePhone(typeof body.phone === "string" ? body.phone : "");
  const eventId = typeof body.eventId === "string" ? body.eventId.trim() : "";
  const categoryId = typeof body.categoryId === "string" && body.categoryId ? body.categoryId : null;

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

  const { error: insertError } = await supabaseAdmin.from("contestants").insert({
    event_id: event.id,
    name,
    phone,
    category_id: categories.length ? categoryId : null,
    status: "pending",
  });
  if (insertError) {
    // The database unique constraint is the race-safe duplicate guard when configured.
    if (insertError.code === "23505") return fail("This number is already registered for this event", 409);
    return fail("Could not save your entry. Try again.", 500);
  }

  return NextResponse.json({ ok: true });
}
