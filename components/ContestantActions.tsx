"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ContestantActions({
  id,
  name,
  pending,
}: {
  id: string;
  name: string;
  pending: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function approve() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/contestants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) alert(data.error ?? "Could not approve");
      else router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(`Delete ${name}? This cannot be undone.`)) return;
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/contestants?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) alert(data.error ?? "Could not delete");
      else router.refresh();
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {pending && (
        <button disabled={busy} onClick={approve} className="font-medium text-green-400 hover:text-green-300 disabled:opacity-50">
          {busy ? "Working..." : "Approve"}
        </button>
      )}
      <button disabled={busy} onClick={remove} className="text-red-400 hover:text-red-300 disabled:opacity-50">
        {busy ? "Working..." : pending ? "Reject" : "Delete"}
      </button>
    </>
  );
}
