import Link from "next/link";
import { SITE } from "@/lib/site";

const links = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-lg font-bold">
          {SITE.name}
        </Link>
        <nav className="flex items-center gap-6 text-sm text-zinc-300">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white">
              {l.label}
            </Link>
          ))}
          <Link
            href="/events"
            className="rounded-lg bg-purple-600 px-4 py-2 font-medium text-white"
          >
            Buy ticket
          </Link>
        </nav>
      </div>
    </header>
  );
}