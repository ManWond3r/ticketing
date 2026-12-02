"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Category = { id: string; name: string };

export default function AdminCategoryManager({
  eventId,
  categories,
}: {
  eventId: string;
  categories: Category[];
}) {
  const router = useRouter();
  const [names, setNames] = useState(() => Object.fromEntries(categories.map((c) => [c.id, c.name])));
  const [newName, setNewName] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(categoryId: string | null) {
    if (busyId) return;
    const name = categoryId ? names[categoryId] ?? "" : newName;
    setBusyId(categoryId ?? "new");
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, categoryId, name }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not save category");
        return;
      }
      if (!categoryId) setNewName("");
      setMessage("Category saved.");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="mt-10 max-w-2xl rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
      <h2 className="font-serif text-2xl font-semibold">Contestant categories</h2>
      <p className="mt-1 text-sm text-zinc-400">Contestants can choose from these categories during registration. Categories are retained to preserve existing entries.</p>
      {categories.length > 0 && (
        <ul className="mt-5 space-y-3">
          {categories.map((category) => (
            <li key={category.id} className="flex flex-wrap gap-2">
              <input
                aria-label={`Category name ${category.name}`}
                value={names[category.id] ?? ""}
                onChange={(event) => setNames((current) => ({ ...current, [category.id]: event.target.value }))}
                maxLength={60}
                className="min-w-48 flex-1 rounded-lg bg-zinc-900 px-3 py-2 ring-1 ring-white/10 focus:ring-[#d8b66a]"
              />
              <button
                type="button"
                disabled={!!busyId}
                onClick={() => save(category.id)}
                className="rounded-lg border border-[#d8b66a]/40 px-4 py-2 text-[#e1c477] disabled:opacity-50"
              >
                {busyId === category.id ? "Saving..." : "Save"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <input
          aria-label="New category name"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          placeholder="Add a category"
          maxLength={60}
          className="min-w-48 flex-1 rounded-lg bg-zinc-900 px-3 py-2 ring-1 ring-white/10 focus:ring-[#d8b66a]"
        />
        <button
          type="button"
          disabled={!!busyId}
          onClick={() => save(null)}
          className="rounded-lg bg-[#d8b66a] px-4 py-2 font-semibold text-zinc-950 disabled:opacity-50"
        >
          {busyId === "new" ? "Adding..." : "Add category"}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-emerald-300">{message}</p>}
    </section>
  );
}
