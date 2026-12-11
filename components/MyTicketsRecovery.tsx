"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { isCompleteTicketBundle } from "@/lib/ticket-recovery-rules";

export default function MyTicketsRecovery() {
  const [recoveryCode, setRecoveryCode] = useState("");
  const [tickets, setTickets] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function recover(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setTickets([]);
    setMessage("");
    try {
      const response = await fetch("/api/tickets/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ recoveryCode: recoveryCode.trim() }),
        signal: AbortSignal.timeout(15_000),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 202 && result.status === "pending") {
        setMessage("Payment is still pending. Keep this code and check again after the M-Pesa confirmation arrives.");
      } else if (response.status === 202 && result.status === "processing") {
        setMessage("Payment is confirmed. Ticket QR codes are still being prepared; check again shortly.");
      } else if (result.status === "failed") {
        setMessage("This payment failed. No tickets were issued.");
      } else if (!response.ok) {
        setMessage(result.error ?? "Tickets could not be retrieved. Please try again.");
      } else if (
        result.status === "completed" &&
        isCompleteTicketBundle("completed", "ticket", Number(result.quantity), result.tickets)
      ) {
        setTickets(result.tickets);
        setMessage("Your ticket QR codes are ready.");
      } else {
        setMessage("Tickets are not available for this recovery code.");
      }
    } catch {
      setMessage("Network error while retrieving tickets. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-16">
      <section className="rounded-2xl border border-white/10 bg-zinc-950/80 p-5 shadow-2xl sm:p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-[#d8b66a]">Ticket recovery</p>
        <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">My Tickets</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-300 sm:text-base">
          Enter the private recovery code you saved during checkout. It is the proof that lets you retrieve the ticket QR codes.
        </p>
        <form onSubmit={recover} className="mt-6 space-y-3">
          <label htmlFor="recovery-code" className="block text-sm font-medium text-zinc-200">Recovery code</label>
          <input
            id="recovery-code"
            required
            maxLength={43}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            inputMode="text"
            value={recoveryCode}
            onChange={(event) => setRecoveryCode(event.target.value.trim())}
            className="min-h-12 w-full rounded-lg border border-white/15 bg-black/30 px-3 font-mono text-sm text-white outline-none focus:border-[#d8b66a]"
            placeholder="Paste your 43-character code"
          />
          <button type="submit" disabled={busy} className="min-h-12 w-full rounded-lg bg-[#d8b66a] px-4 py-3 font-semibold text-zinc-950 hover:bg-[#e8ce8e] disabled:opacity-60">
            {busy ? "Checking tickets..." : "Retrieve my tickets"}
          </button>
        </form>
        {message && <p className="mt-4 rounded-lg bg-white/5 p-3 text-sm text-zinc-200" role="status">{message}</p>}
        {tickets.length > 0 && (
          <div className="mt-6 space-y-4" aria-label="Recovered ticket QR codes">
            {tickets.map((code, index) => (
              <article key={code} className="rounded-xl bg-white p-4 text-center text-zinc-900 sm:p-6">
                <h2 className="font-semibold">Ticket {index + 1} of {tickets.length}</h2>
                <QRCodeSVG value={code} className="mx-auto mt-3 h-48 w-48 max-w-full" />
                <p className="mt-3 break-all font-mono text-xs">{code}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
