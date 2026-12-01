import Link from "next/link";
import { SITE } from "@/lib/site";

const links = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
  { href: "/host", label: "Host an event" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          {SITE.name}
        </Link>

        <nav className="hidden gap-6 text-sm text-zinc-300 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>

        <Link
          href="/events"
          className="hidden rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium md:block"
        >
          Browse events
        </Link>

        {/* Mobile menu: plain HTML <details>, no JavaScript needed */}
        <details className="relative md:hidden">
          <summary className="cursor-pointer list-none rounded-lg border border-zinc-700 px-3 py-2 text-sm">
            Menu
          </summary>
          <div className="absolute right-0 mt-2 w-48 rounded-xl border border-zinc-800 bg-zinc-900 p-2">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="block rounded-lg px-3 py-2 text-sm hover:bg-zinc-800"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </details>
      </div>
    </header>
  );
}