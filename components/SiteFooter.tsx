import Link from "next/link";
import { SITE } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-zinc-800">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm text-zinc-400 sm:grid-cols-3">
        <div>
          <p className="text-base font-semibold text-white">{SITE.name}</p>
          <p className="mt-2">{SITE.tagline}</p>
        </div>
        <div className="space-y-2">
          <p className="font-medium text-white">Explore</p>
          <Link href="/events" className="block hover:text-white">Events</Link>
          <Link href="/host" className="block hover:text-white">Host an event</Link>
          <Link href="/contact" className="block hover:text-white">Contact</Link>
        </div>
        <div className="space-y-2">
          <p className="font-medium text-white">Contact</p>
          <a href={`mailto:${SITE.email}`} className="block hover:text-white">
            {SITE.email}
          </a>
        </div>
      </div>
      <p className="border-t border-zinc-800 py-4 text-center text-xs text-zinc-500">
         © 2026 {SITE.name}. All rights reserved.
      </p>
    </footer>
  );
}