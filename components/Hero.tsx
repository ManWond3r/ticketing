import Link from "next/link";
import { SITE } from "@/lib/site";

const perks = ["M-Pesa payments", "QR e-tickets", "Live paid voting"];

export default function Hero() {
  return (
    <section className="bg-linear-to-br from-purple-900/40 via-zinc-950 to-zinc-950">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <p className="text-sm font-medium uppercase tracking-widest text-purple-400">
          {SITE.name}
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">
          Tickets, votes and unforgettable events, all in one place.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-zinc-400">
          Buy your ticket, back your favourite contestant, or host your own
          event and get paid straight to M-Pesa.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/events"
            className="rounded-lg bg-purple-600 px-6 py-3 font-medium"
          >
            Browse events
          </Link>
          <Link
            href="/host"
            className="rounded-lg border border-zinc-700 px-6 py-3 font-medium"
          >
            Host an event
          </Link>
        </div>

        <ul className="mt-10 flex flex-wrap gap-3 text-sm text-zinc-300">
          {perks.map((p) => (
            <li key={p} className="rounded-full border border-zinc-800 px-4 py-1.5">
              {p}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}