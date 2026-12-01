import Link from "next/link";

export default function HostCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <div className="rounded-3xl bg-linear-to-r from-purple-700 to-purple-900 p-8 sm:p-12">
        <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">
          Running an event? Sell tickets and collect votes in minutes.
        </h2>
        <p className="mt-4 max-w-xl text-purple-100">
          Create your event, share the link, and watch sales and votes come in
          live. Withdraw your earnings to M-Pesa.
        </p>
        <Link
          href="/host"
          className="mt-6 inline-block rounded-lg bg-white px-6 py-3 font-medium text-purple-900"
        >
          Host an event
        </Link>
      </div>
    </section>
  );
}