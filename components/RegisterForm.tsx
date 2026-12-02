"use client";

import { useEffect, useState } from "react";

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
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    if (!photo) {
      setError("Choose a contestant photograph.");
      return;
    }
    if (photo.size > 4 * 1024 * 1024) {
      setError("Photo must be under 4 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      setError("Choose a JPEG, PNG or WebP photo.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("eventId", eventId);
      form.set("name", name);
      form.set("phone", phone);
      form.set("categoryId", categoryId);
      if (photo) form.set("photo", photo);
      const res = await fetch("/api/register", { method: "POST", body: form });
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
        <label htmlFor="contestant-name" className="text-sm text-zinc-300">Contestant full name</label>
        <input id="contestant-name" value={name} onChange={(e) => setName(e.target.value)} className={input} required minLength={2} maxLength={60} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="contestant-phone" className="text-sm text-zinc-300">Phone number</label>
        <input
          id="contestant-phone"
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
          <label htmlFor="contestant-category" className="text-sm text-zinc-300">Category</label>
          <select
            id="contestant-category"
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
      <div>
        <label htmlFor="contestant-photo" className="text-sm text-zinc-300">Contestant photograph</label>
        <p className="mt-1 text-xs text-zinc-500">JPEG, PNG or WebP · maximum 4 MB</p>
        {preview && <img src={preview} alt="Selected contestant photograph preview" className="mt-3 h-48 w-40 rounded-xl border border-white/10 object-cover" />}
        <input
          id="contestant-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(event) => {
            const file = event.currentTarget.files?.[0] ?? null;
            setPhoto(file);
            setPreview((current) => {
              if (current) URL.revokeObjectURL(current);
              return file ? URL.createObjectURL(file) : "";
            });
            if (file && file.size > 4 * 1024 * 1024) setError("Photo must be under 4 MB.");
            else if (file && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) setError("Choose a JPEG, PNG or WebP photo.");
            else setError("");
          }}
          className={input}
        />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        disabled={busy}
        type="submit"
        className="w-full rounded-lg bg-[#d8b66a] py-3 font-semibold text-zinc-950 disabled:opacity-50"
      >
        {busy ? "Sending..." : "Submit entry"}
      </button>
    </form>
  );
}
