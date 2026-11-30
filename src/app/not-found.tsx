import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
        404 — Page Not Found
      </p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The product, repair ticket, or page you requested doesn&apos;t exist or
        may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back Home
        </Link>
        <Link
          href="/products"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Browse Products
        </Link>
      </div>
    </main>
  );
}
