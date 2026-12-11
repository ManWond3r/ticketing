"use client";

import { useState } from "react";
import Link from "next/link";

export default function TicketRecoveryCode({ code }: { code: string }) {
  const [message, setMessage] = useState("");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Recovery code copied.");
    } catch {
      setMessage("Copy is unavailable here. Select the code and copy it manually.");
    }
  }

  function saveCode() {
    const file = new Blob([`CrownHub ticket recovery code\n\n${code}\n\nKeep this code private. Anyone with it can retrieve these ticket QR codes.\n`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "crownhub-ticket-recovery-code.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    setMessage("Recovery code saved to a file.");
  }

  return (
    <section className="mt-5 rounded-xl border border-[#d8b66a]/40 bg-[#d8b66a]/10 p-4 text-left" aria-label="Ticket recovery code">
      <h4 className="font-semibold text-[#f3d77a]">Save your ticket recovery code</h4>
      <p className="mt-1 text-sm text-zinc-300">
        Keep this private code. You will need it to retrieve these tickets after leaving this page.
      </p>
      <label htmlFor="ticket-recovery-code" className="sr-only">Ticket recovery code</label>
      <input
        id="ticket-recovery-code"
        readOnly
        value={code}
        onFocus={(event) => event.currentTarget.select()}
        className="mt-3 w-full select-all rounded-lg border border-white/15 bg-black/30 px-3 py-3 font-mono text-sm tracking-wide text-white"
        aria-describedby="ticket-recovery-code-help"
      />
      <p id="ticket-recovery-code-help" className="mt-2 text-xs text-zinc-400">
        The code is shown only during this checkout. Save it somewhere private; CrownHub does not store it in this browser.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={copyCode} className="min-h-11 flex-1 rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/5">
          Copy code
        </button>
        <button type="button" onClick={saveCode} className="min-h-11 flex-1 rounded-lg bg-[#d8b66a] px-3 py-2 text-sm font-semibold text-zinc-950 hover:bg-[#e8ce8e]">
          Save code
        </button>
      </div>
      {message && <p className="mt-2 text-xs text-zinc-300" role="status">{message}</p>}
      <Link href="/my-tickets" className="mt-3 inline-flex min-h-11 items-center text-sm text-[#f3d77a] underline underline-offset-4">
        Open My Tickets recovery
      </Link>
    </section>
  );
}
