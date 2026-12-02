"use client";

import { useRouter } from "next/navigation";

export default function DeleteEventButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();

  async function remove() {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/events?id=${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) alert(data.error ?? "Could not delete");
    router.refresh();
  }

  return (
    <button onClick={remove} className="text-red-400 hover:text-red-300">
      Delete
    </button>
  );
}