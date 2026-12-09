"use client";

import { useEffect, useRef, useState } from "react";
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

async function downloadTicketSheet(container: HTMLElement, ticketCodes: string[]) {
  const qrCodes = Array.from(container.querySelectorAll("svg"));
  if (!ticketCodes.length || qrCodes.length !== ticketCodes.length) {
    throw new Error("Ticket QR codes are not ready to download");
  }

  const images = await Promise.all(
    qrCodes.map(async (svg) => {
      const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(svg)], {
          type: "image/svg+xml;charset=utf-8",
        })
      );
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
      } finally {
        URL.revokeObjectURL(url);
      }
    })
  );

  const cardHeight = 240;
  const canvas = document.createElement("canvas");
  canvas.width = 680;
  canvas.height = cardHeight * ticketCodes.length;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare ticket image");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  images.forEach((image, index) => {
    const top = index * cardHeight;
    context.strokeStyle = "#e4e4e7";
    context.lineWidth = 2;
    context.strokeRect(12, top + 12, canvas.width - 24, cardHeight - 24);
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 30, top + 30, 180, 180);
    context.fillStyle = "#18181b";
    context.font = "bold 22px Arial, sans-serif";
    context.fillText(`CrownHub ticket ${index + 1}`, 240, top + 82);
    context.font = "15px Arial, sans-serif";
    context.fillText("Show this QR code at the entrance", 240, top + 116);
    context.font = "13px monospace";
    context.fillText(ticketCodes[index], 240, top + 151, 400);
  });

  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create ticket image"));
    }, "image/png");
  });
  const downloadUrl = URL.createObjectURL(png);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = ticketCodes.length === 1 ? "crownhub-ticket.png" : "crownhub-tickets.png";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

export default function CheckoutButton(p: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"form" | "waiting" | "done">("form");
  const [error, setError] = useState("");
  const [tickets, setTickets] = useState<string[]>([]);
  const [pendingTransactionId, setPendingTransactionId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const autoDownloadKeyRef = useRef("");

  const total = p.unitPrice * quantity;
  const max = p.type === "ticket" ? 10 : 100;

  useEffect(() => {
    if (step !== "done" || p.type !== "ticket" || !tickets.length) return;
    const downloadKey = tickets.join("|");
    if (autoDownloadKeyRef.current === downloadKey) return;

    const timer = window.setTimeout(() => {
      if (autoDownloadKeyRef.current === downloadKey) return;
      autoDownloadKeyRef.current = downloadKey;
      if (qrContainerRef.current) {
        void downloadTicketSheet(qrContainerRef.current, tickets).catch(() => {
          setDownloadError("Your tickets are ready. Use the button below to download them.");
        });
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [p.type, step, tickets]);

  async function saveTickets() {
    if (!qrContainerRef.current) return;
    setDownloadError("");
    try {
      await downloadTicketSheet(qrContainerRef.current, tickets);
    } catch {
      setDownloadError("We couldn't create the download. Please try again or contact the event organizer.");
    }
  }

  function close() {
    if (step === "done") router.refresh(); // update the vote totals
    setOpen(false);
    setStep("form");
    setError("");
    setDownloadError("");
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
          setError(
            "We couldn't confirm this payment. Check your M-Pesa messages. If you may have been charged, contact the event organizer before trying again."
          );
          setPendingTransactionId(null);
          setStep("form");
          return;
        }
      }
      setError(
        "We're still waiting for confirmation. Check your M-Pesa messages; if you approved the request, please give it a little more time."
      );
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
                <p className="text-lg font-medium">
                  {pendingTransactionId ? "Complete your payment" : "Preparing your payment"}
                </p>
                <p className="mt-2 text-sm text-zinc-400">
                  {pendingTransactionId
                    ? `Check your phone and approve the payment request. ${p.type === "ticket" ? "Your tickets will appear here" : "Your votes will be counted"} once your payment is confirmed.`
                    : "Please wait while we prepare your payment request."}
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
                    <p className="text-sm text-zinc-400">
                      Your ticket{tickets.length === 1 ? " is" : "s are"} ready. A download should start automatically; if it doesn&apos;t, use the button below. Show the QR code{tickets.length === 1 ? "" : "s"} at the entrance.
                    </p>
                    <div ref={qrContainerRef} className="space-y-4">
                      {tickets.map((code) => (
                        <div key={code} className="rounded-xl bg-white p-4">
                          <QRCodeSVG value={code} className="mx-auto h-40 w-40" />
                          <p className="mt-2 break-all text-xs text-zinc-600">{code}</p>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={saveTickets}
                      className="w-full rounded-lg border border-zinc-700 py-2 font-medium hover:border-[#d8b66a]"
                    >
                      Download ticket QR code{tickets.length === 1 ? "" : "s"}
                    </button>
                    {downloadError && <p className="text-sm text-amber-300">{downloadError}</p>}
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
