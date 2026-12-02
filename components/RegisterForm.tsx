"use client";

import { useState } from "react";

type Category = { id: string; name: string };

export default function RegisterForm({
  eventId,
  categories,
}: {
  eventId: string;
  categories: Category[];
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, name, phone, categoryId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong");
      else setDone(true);
    } catch {
      setError("Network error. Please try again.");
    }
    finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mt-8 rounded-2xl bg-zinc-900 p-6">
        <p className="text-xl font-semibold">Entry received ✓</p>
        <p className="mt-2 text-zinc-400">
          The organizer will review it. Once approved, you will appear on the voting page.
        </p>
      </div>
    );
  }

  const input =
    "mt-1 w-full rounded-lg bg-zinc-800 px-3 py-2 outline-none ring-1 ring-zinc-700 focus:ring-purple-600";

  return (
    <form onSubmit={submit} className="mt-8 max-w-md space-y-4">
      <div>
        <label className="text-sm text-zinc-400">Full name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} className={input} required minLength={2} maxLength={60} autoComplete="name" />
      </div>
      <div>
        <label className="text-sm text-zinc-400">M-Pesa number</label>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0712345678"
          inputMode="tel"
          required
          autoComplete="tel"
          maxLength={16}
          className={input}
        />
      </div>
      {categories.length > 0 && (
        <div>
          <label className="text-sm text-zinc-400">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={input}
            required
          >
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        disabled={busy}
        type="submit"
        className="w-full rounded-lg bg-purple-600 py-3 font-medium disabled:opacity-50"
      >
        {busy ? "Sending..." : "Submit entry"}
      </button>
    </form>
  );
}
