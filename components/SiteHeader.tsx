import Link from "next/link";
import { SITE } from "@/lib/site";

const links = [
  { href: "/events", label: "Events" },
  { href: "/tickets", label: "Tickets" },
  { href: "/vote", label: "Voting" },
  { href: "/my-tickets", label: "My Tickets" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09080b]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-wide sm:gap-3 sm:text-lg">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#d8b66a]/40 bg-[#d8b66a]/10 font-serif text-[#e1c477]">C</span>
          <span>{SITE.name}</span>
        </Link>
        <details className="relative sm:hidden">
          <summary className="flex cursor-pointer list-none items-center rounded-lg border border-white/15 px-3 py-2 text-sm text-zinc-200 focus-visible:outline-[#d8b66a]">
            Menu
          </summary>
          <nav aria-label="Main navigation" className="absolute right-0 top-full mt-2 flex min-w-52 flex-col gap-1 rounded-xl border border-white/10 bg-[#111014] p-2 text-sm text-zinc-200 shadow-2xl">
            <Link href="/events" className="rounded-lg px-3 py-2 hover:bg-white/5">Events</Link>
            <Link href="/tickets" className="rounded-lg px-3 py-2 hover:bg-white/5">Tickets</Link>
            <Link href="/vote" className="rounded-lg px-3 py-2 hover:bg-white/5">Voting</Link>
            <Link href="/my-tickets" className="rounded-lg px-3 py-2 hover:bg-white/5">My Tickets</Link>
            <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-white/5">Organizer sign in</Link>
          </nav>
        </details>
        <nav aria-label="Main navigation" className="hidden items-center gap-3 text-sm text-zinc-300 sm:flex sm:gap-6">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="shrink-0 rounded-lg border border-white/10 px-2.5 py-2 transition hover:border-[#d8b66a]/60 hover:bg-white/5 sm:px-4">
              {l.label}
            </Link>
          ))}
          <Link href="/login" className="shrink-0 rounded-lg bg-[#d8b66a] px-2.5 py-2 font-semibold text-zinc-950 transition hover:bg-[#e8ce8e] sm:px-4">
            Organizer
          </Link>
        </nav>
      </div>
    </header>
  );
}
