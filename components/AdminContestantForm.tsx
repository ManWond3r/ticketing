"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type EventOption = { id: string; title: string };
type ContestantData = { id: string; name: string; photo_url: string | null };

export default function AdminContestantForm({
  events,
  contestant,
}: {
  events?: EventOption[];
  contestant?: ContestantData;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    if (contestant) fd.set("id", contestant.id);
    try {
      const res = await fetch("/api/admin/contestants", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        setBusy(false);
        return;
      }
      router.push("/admin/contestants");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  }

  const input =
    "mt-1 w-full rounded-lg bg-zinc-800 px-3 py-2 outline-none ring-1 ring-zinc-700 focus:ring-purple-600";
  const label = "text-sm text-zinc-400";

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      {!contestant && (
        <div>
          <label className={label}>Event</label>
          <select name="event_id" defaultValue="" className={input}>
            <option value="">Choose an event</option>
            {(events ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={label}>Name</label>
        <input name="name" defaultValue={contestant?.name ?? ""} className={input} />
      </div>
      <div>
        <label className={label}>Photo (image, max 4 MB)</label>
        {contestant?.photo_url && (
          <img src={contestant.photo_url} alt="" className="mt-2 h-32 rounded-lg object-cover" />
        )}
        <input type="file" name="photo" accept="image/*" className={input} />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        disabled={busy}
        className="w-full rounded-lg bg-[#d8b66a] py-3 font-semibold text-zinc-950 disabled:opacity-50"
      >
        {busy ? "Saving..." : contestant ? "Save changes" : "Add contestant"}
      </button>
    </form>
  );
}
