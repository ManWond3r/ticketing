import Link from "next/link";
import { SITE } from "@/lib/site";

const links = [
  { href: "/events", label: "Discover" },
  { href: "/events#events", label: "Tickets" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09080b]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-3 text-lg font-semibold tracking-wide">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-[#d8b66a]/40 bg-[#d8b66a]/10 font-serif text-[#e1c477]">C</span>
          <span>{SITE.name}</span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-3 text-sm text-zinc-300 sm:gap-6">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white">
              {l.label}
            </Link>
          ))}
          <Link
            href="/events"
            className="rounded-lg bg-[#d8b66a] px-4 py-2 font-semibold text-zinc-950 transition hover:bg-[#e8ce8e]"
          >
            Vote / Register
          </Link>
          <Link href="/login" className="hidden rounded-lg border border-white/15 px-4 py-2 hover:border-[#d8b66a]/60 hover:text-white sm:inline-flex">
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
