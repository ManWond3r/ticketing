"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";

type Props = {
  eventId: string;
  type: "ticket" | "vote";
  unitPrice: number;
  label: string;
  className?: string;
  contestantId?: string;
  contestantName?: string;
};

export default function CheckoutButton(p: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"form" | "waiting" | "done">("form");
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<string[]>([]);
  const [pendingTransactionId, setPendingTransactionId] = useState<string | null>(null);

  const total = p.unitPrice * quantity;
  const max = p.type === "ticket" ? 10 : 100;

  function close() {
    if (step === "done") router.refresh(); // update the vote totals
    setOpen(false);
    setStep("form");
    setError("");
    setTickets([]);
    setQuantity(1);
    if (step === "done") setPendingTransactionId(null);
  }

  async function pay() {
    setError("");
    setStep("waiting");
    try {
      let transactionId = pendingTransactionId;
      if (!transactionId) {
        const res = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: p.eventId,
            type: p.type,
            quantity,
            phone,
            contestantId: p.contestantId,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error ?? "Something went wrong");
          setStep("form");
          return;
        }
        transactionId = data.transactionId;
        if (typeof transactionId !== "string" || !transactionId) {
          setError("The payment request did not return an order reference. Contact the organizer.");
          setStep("form");
          return;
        }
        setPendingTransactionId(transactionId);
      }

      // Check every 2 seconds, for up to 1 minute, whether the payment went through
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const statusResponse = await fetch(`/api/checkout/${transactionId}`, { cache: "no-store" });
        const s = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(s.error ?? "Could not check payment status");
        if (s.status === "completed") {
          setTickets(s.tickets ?? []);
          setStep("done");
          return;
        }
        if (s.status === "failed") {
          setError("Payment failed or was cancelled.");
          setPendingTransactionId(null);
          setStep("form");
          return;
        }
      }
      setError("Payment is still pending. Do not pay again; check its status here shortly.");
      setStep("form");
    } catch {
      setError("Network error. Please try again.");
      setStep("form");
    }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={p.className}>
        {p.label}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-900 p-6 text-white">
            {step === "form" && (
              <>
                <h3 className="text-xl font-semibold">
                  {p.type === "ticket" ? "Buy tickets" : `Vote for ${p.contestantName}`}
                </h3>

                <label className="mt-4 block text-sm text-zinc-400">
                  {p.type === "ticket" ? "Number of tickets" : "Number of votes"}
                </label>
                <div className="mt-1 flex items-center gap-3">
                  <button disabled={!!pendingTransactionId} className="h-10 w-10 rounded-lg bg-zinc-800 disabled:opacity-40"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button>
                  <span className="w-8 text-center text-lg">{quantity}</span>
                  <button disabled={!!pendingTransactionId} className="h-10 w-10 rounded-lg bg-zinc-800 disabled:opacity-40"
                    onClick={() => setQuantity(Math.min(max, quantity + 1))}>+</button>
                </div>

                <label className="mt-4 block text-sm text-zinc-400">M-Pesa number</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0712345678"
                  inputMode="tel"
                  className="mt-1 w-full rounded-lg bg-zinc-800 px-3 py-2 outline-none"
                  disabled={!!pendingTransactionId}
                />

                {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

                <div className="mt-6 flex gap-3">
                  <button onClick={close} className="flex-1 rounded-lg border border-zinc-700 py-2">
                    Cancel
                  </button>
                  <button onClick={pay} className="flex-1 rounded-lg bg-[#d8b66a] py-2 font-semibold text-zinc-950">
                    {pendingTransactionId ? "Check payment status" : `Pay KES ${total.toLocaleString()}`}
                  </button>
                </div>
              </>
            )}

            {step === "waiting" && (
              <div className="py-8 text-center">
                <p className="text-lg font-medium">Payment request pending</p>
                <p className="mt-2 text-sm text-zinc-400">
                  Daraja accepted the KES {total.toLocaleString()} request. Check your phone for a prompt. This sandbox request may not appear on a handset; tickets and votes are added only after Safaricom confirms payment.
                </p>
              </div>
            )}

            {step === "done" && (
              <div className="text-center">
                <p className="text-xl font-semibold">Payment confirmed ✓</p>
                {p.type === "vote" ? (
                  <p className="mt-2 text-zinc-400">
                    Your {quantity} vote{quantity > 1 ? "s" : ""} for {p.contestantName} counted.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    <p className="text-sm text-zinc-400">Show this at the entrance. Screenshot it!</p>
                    {tickets.map((code) => (
                      <div key={code} className="rounded-xl bg-white p-4">
                        <QRCodeSVG value={code} className="mx-auto h-40 w-40" />
                        <p className="mt-2 break-all text-xs text-zinc-600">{code}</p>
                      </div>
                    ))}
                  </div>
                )}
                <button onClick={close} className="mt-6 w-full rounded-lg bg-[#d8b66a] py-2 font-semibold text-zinc-950">
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
