"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function login() {
    setError("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError("Wrong email or password");
      setBusy(false);
      return;
    }
    router.push("/admin");
  }

  const input =
    "mt-1 w-full rounded-lg bg-zinc-800 px-3 py-2 outline-none ring-1 ring-zinc-700 focus:ring-purple-600";

  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-serif text-3xl font-bold">Organizer sign in</h1>
      <div className="mt-6 space-y-4">
        <div>
          <label className="text-sm text-zinc-400">Email</label>
          <input value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </div>
        <div>
          <label className="text-sm text-zinc-400">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          onClick={login}
          disabled={busy}
          className="w-full rounded-lg bg-[#d8b66a] py-3 font-semibold text-zinc-950 disabled:opacity-50"
        >
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </div>
    </main>
  );
}
